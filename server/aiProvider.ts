import { ThinkingLevel } from "@google/genai";
import type { AiExecutionAttempt, AiExecutionMetadata, AiExecutionSource } from "../src/domain/aiTypes.ts";
import {
  createGeminiClient,
  getConfiguredGeminiModel,
  getConfiguredGroqModel,
  getConfiguredOpenRouterModel,
  getConfiguredSecondaryGeminiModel,
  hasGeminiApiKey,
  hasGroqApiKey,
  hasOpenRouterApiKey,
  redactSensitiveText,
  supportsThinkingLevel,
} from "./geminiClient.ts";

export interface GeminiClientLike {
  models: {
    generateContent(params: {
      model: string;
      contents: string;
      config?: Record<string, unknown>;
    }): Promise<{ text?: string }>;
  };
}

export interface OpenAiCompatibleClientLike {
  chatCompletion(params: {
    url: string;
    apiKey: string;
    model: string;
    systemInstruction: string;
    prompt: string;
    headers?: Record<string, string>;
    timeoutMs?: number;
    signal?: AbortSignal;
  }): Promise<string>;
}

export interface StructuredAiProviderOptions<T> {
  featureName: string;
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
  validateAndParse: (rawText: string) => T;
  buildRuleBasedFallback: (reason: string) => T;
  primaryModel?: string;
  secondaryModel?: string | null;
  groqModel?: string;
  openrouterModel?: string;
  client?: GeminiClientLike | null;
  openAiClient?: OpenAiCompatibleClientLike | null;
  apiKeyAvailable?: boolean;
  groqApiKeyAvailable?: boolean;
  openrouterApiKeyAvailable?: boolean;
  maxAttemptsPerModel?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  timeoutMs?: number;
  totalBudgetMs?: number;
  signal?: AbortSignal;
  sleepFn?: (ms: number) => Promise<void>;
  randomFn?: () => number;
  logger?: (level: "info" | "warn" | "error", message: string) => void;
}

export interface StructuredAiExecutionResult<T> {
  data: T;
  aiMeta: AiExecutionMetadata;
}

export interface ClassifiedAiError {
  code: string;
  httpStatus?: number;
  retryable: boolean;
  permanentAccountOrRequestError: boolean;
  retryAfterMs: number | null;
  publicReason: string;
}

const DEFAULT_BASE_BACKOFF_MS = 450;
const DEFAULT_MAX_BACKOFF_MS = 4500;
const DEFAULT_MAX_ATTEMPTS_PER_MODEL = 2;
const DEFAULT_PROVIDER_TIMEOUT_MS = 20_000;
const DEFAULT_TOTAL_BUDGET_MS = 38_000;

let lastExecutionSnapshot: {
  featureName: string;
  source: AiExecutionSource;
  isAiGenerated: boolean;
  modelUsed: string | null;
  fallbackUsed: boolean;
  errorCode?: string;
  timestamp: string;
} | null = null;

export function getLastAiExecutionSnapshot() {
  return lastExecutionSnapshot;
}

function recordLastExecution(
  featureName: string,
  meta: AiExecutionMetadata,
  errorCode?: string
): void {
  lastExecutionSnapshot = {
    featureName,
    source: meta.source,
    isAiGenerated: meta.isAiGenerated,
    modelUsed: meta.modelUsed,
    fallbackUsed: meta.fallbackUsed,
    errorCode,
    timestamp: new Date().toISOString(),
  };
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeAbortError(message = "ABORTED: AI provider request cancelled."): Error {
  return Object.assign(new Error(message), {
    name: "AbortError",
    code: "ABORTED",
    statusCode: 499,
  });
}

async function runWithTimeout<R>(
  promise: Promise<R>,
  timeoutMs: number,
  label: string,
  signal?: AbortSignal
): Promise<R> {
  if (signal?.aborted) {
    throw makeAbortError(`ABORTED: ${label} cancelled by caller.`);
  }

  const racers: Promise<R>[] = [promise];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;

  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    racers.push(
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`TIMEOUT: ${label} exceeded ${timeoutMs}ms.`));
        }, timeoutMs);
      })
    );
  }

  if (signal) {
    racers.push(
      new Promise<never>((_resolve, reject) => {
        onAbort = () => reject(makeAbortError(`ABORTED: ${label} cancelled by caller.`));
        signal.addEventListener("abort", onAbort, { once: true });
      })
    );
  }

  try {
    return await Promise.race(racers);
  } finally {
    if (timer) clearTimeout(timer);
    if (signal && onAbort) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}

async function sleepWithSignal(
  ms: number,
  sleepFn: (waitMs: number) => Promise<void>,
  signal?: AbortSignal
): Promise<void> {
  if (ms <= 0) return;
  if (signal?.aborted) {
    throw makeAbortError("ABORTED: AI backoff interrupted by caller.");
  }
  let onAbort: (() => void) | undefined;
  try {
    await Promise.race([
      sleepFn(ms),
      ...(signal
        ? [
            new Promise<never>((_resolve, reject) => {
              onAbort = () => reject(makeAbortError("ABORTED: AI backoff interrupted by caller."));
              signal.addEventListener("abort", onAbort, { once: true });
            }),
          ]
        : []),
    ]);
  } finally {
    if (signal && onAbort) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}

export function extractRetryAfterMs(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const errObj = err as Record<string, unknown>;

  const directHeader =
    readHeaderValue(errObj.headers, "retry-after") ??
    readHeaderValue(
      (errObj.response as Record<string, unknown> | undefined)?.headers,
      "retry-after"
    );
  const parsedDirect = parseRetryAfterHeader(directHeader);
  if (parsedDirect !== null) return parsedDirect;

  const message = redactSensitiveText(err);
  const retryDelayMatch = message.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
  if (retryDelayMatch) {
    const secs = Number(retryDelayMatch[1]);
    if (Number.isFinite(secs) && secs >= 0) {
      return Math.round(secs * 1000);
    }
  }

  const retryAfterTextMatch = message.match(/retry[- ]after\s*[:=]\s*(\d+)/i);
  if (retryAfterTextMatch) {
    const secs = Number(retryAfterTextMatch[1]);
    if (Number.isFinite(secs) && secs >= 0) {
      return Math.round(secs * 1000);
    }
  }

  return null;
}

function readHeaderValue(headers: unknown, name: string): string | null {
  if (!headers) return null;
  if (typeof (headers as { get?: (n: string) => string | null }).get === "function") {
    return (headers as { get: (n: string) => string | null }).get(name);
  }
  if (typeof headers === "object") {
    const record = headers as Record<string, unknown>;
    for (const [k, v] of Object.entries(record)) {
      if (k.toLowerCase() === name.toLowerCase() && typeof v === "string") {
        return v;
      }
    }
  }
  return null;
}

function parseRetryAfterHeader(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const asSeconds = Number(trimmed);
  if (Number.isFinite(asSeconds) && asSeconds >= 0) {
    return Math.round(asSeconds * 1000);
  }

  const parsedDateMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedDateMs)) {
    return Math.max(0, parsedDateMs - Date.now());
  }

  return null;
}

function extractHttpStatus(err: unknown, safeMsg: string): number | undefined {
  if (err && typeof err === "object") {
    const obj = err as { status?: unknown; statusCode?: unknown };
    const candidate = obj.status ?? obj.statusCode;
    if (typeof candidate === "number" && candidate >= 100 && candidate <= 599) {
      return candidate;
    }
  }
  const match = safeMsg.match(/\b(400|401|403|404|422|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : undefined;
}

export function classifyAiError(err: unknown, providerName = "AI"): ClassifiedAiError {
  const safeMsg = redactSensitiveText(err);
  const lower = safeMsg.toLowerCase();
  const retryAfterMs = extractRetryAfterMs(err);
  const httpStatus = extractHttpStatus(err, safeMsg);

  if (
    safeMsg.includes("API_KEY_INVALID") ||
    httpStatus === 401 ||
    httpStatus === 403 ||
    /\b(401|403)\b/.test(safeMsg) ||
    lower.includes("unauthorized") ||
    lower.includes("forbidden") ||
    lower.includes("api key") ||
    lower.includes("invalid key") ||
    safeMsg.includes("is not configured")
  ) {
    return {
      code: "API_KEY_INVALID",
      httpStatus: httpStatus ?? 401,
      retryable: false,
      permanentAccountOrRequestError: true,
      retryAfterMs: null,
      publicReason: `${providerName} API key was rejected, missing, or unauthorized.`,
    };
  }

  if (safeMsg.includes("NOT_FOUND") || httpStatus === 404 || /\b404\b/.test(safeMsg)) {
    return {
      code: "MODEL_NOT_FOUND",
      httpStatus: 404,
      retryable: false,
      permanentAccountOrRequestError: false,
      retryAfterMs: null,
      publicReason: `Requested ${providerName} model was not found or is unsupported.`,
    };
  }

  if (
    safeMsg.includes("MALFORMED_AI_RESPONSE") ||
    lower.includes("empty or malformed") ||
    lower.includes("malformed json") ||
    lower.includes("not a json object")
  ) {
    return {
      code: "MALFORMED_AI_RESPONSE",
      httpStatus: httpStatus ?? 422,
      retryable: true,
      permanentAccountOrRequestError: false,
      retryAfterMs: null,
      publicReason: `${providerName} returned an incomplete or malformed structured response.`,
    };
  }

  if (
    safeMsg.includes("TIMEOUT") ||
    lower.includes("timed out") ||
    lower.includes("aborterror") ||
    lower.includes("aborted")
  ) {
    return {
      code: "TIMEOUT",
      httpStatus: 504,
      retryable: true,
      permanentAccountOrRequestError: false,
      retryAfterMs: null,
      publicReason: `${providerName} request timed out before completing.`,
    };
  }

  if (safeMsg.includes("RESOURCE_EXHAUSTED") || httpStatus === 429 || /\b429\b/.test(safeMsg)) {
    const isDailyQuota =
      /GenerateRequestsPerDay|RequestsPerDay|requests per day|free_tier_requests|quota exceeded/i.test(
        safeMsg
      ) || (retryAfterMs !== null && retryAfterMs > 60_000);

    return {
      code: "RESOURCE_EXHAUSTED",
      httpStatus: 429,
      retryable: !isDailyQuota,
      permanentAccountOrRequestError: false,
      retryAfterMs,
      publicReason: isDailyQuota
        ? `${providerName} daily quota limit was reached (429).`
        : `${providerName} API quota or rate limit was reached (429).`,
    };
  }

  if (
    safeMsg.includes("UNAVAILABLE") ||
    httpStatus === 503 ||
    httpStatus === 502 ||
    httpStatus === 504 ||
    httpStatus === 500 ||
    /\b(500|502|503|504)\b/.test(safeMsg) ||
    lower.includes("etimedout") ||
    lower.includes("econnreset") ||
    lower.includes("fetch failed")
  ) {
    return {
      code: "SERVICE_UNAVAILABLE",
      httpStatus: httpStatus ?? 503,
      retryable: true,
      permanentAccountOrRequestError: false,
      retryAfterMs,
      publicReason: `${providerName} service was temporarily unavailable.`,
    };
  }

  return {
    code: "AI_REQUEST_FAILED",
    httpStatus,
    retryable: false,
    permanentAccountOrRequestError: false,
    retryAfterMs: null,
    publicReason: `${providerName} request could not be completed.`,
  };
}

// Alias for backward compatibility with existing tests
export const classifyGeminiError = (err: unknown) => classifyAiError(err, "Gemini");

export function computeRetryDelayMs(
  attemptIndex: number,
  retryAfterMs: number | null,
  baseBackoffMs: number,
  maxBackoffMs: number,
  randomFn: () => number
): number {
  const exp = Math.min(maxBackoffMs, baseBackoffMs * Math.pow(2, Math.max(0, attemptIndex - 1)));
  const jitter = Math.round(exp * 0.25 * Math.min(1, Math.max(0, randomFn())));
  const computed = Math.min(maxBackoffMs, exp + jitter);

  if (retryAfterMs !== null && Number.isFinite(retryAfterMs)) {
    return Math.min(maxBackoffMs, Math.max(0, retryAfterMs));
  }
  return computed;
}

function describeResponseSchema(schema: unknown, depth = 0): string {
  if (!schema || typeof schema !== "object") return "any";
  const node = schema as Record<string, unknown>;
  const rawType = typeof node.type === "string" ? node.type.toUpperCase() : "ANY";
  const desc = typeof node.description === "string" && node.description.trim() ? ` (${node.description.trim()})` : "";

  if (rawType === "OBJECT" && node.properties && typeof node.properties === "object") {
    if (depth > 4) return "object";
    const requiredSet = new Set(Array.isArray(node.required) ? node.required.map(String) : []);
    const props = Object.entries(node.properties as Record<string, unknown>).map(([k, v]) => {
      const req = requiredSet.has(k) ? " [required]" : "";
      return `${"  ".repeat(depth + 1)}"${k}"${req}: ${describeResponseSchema(v, depth + 1)}`;
    });
    return `{\n${props.join(",\n")}\n${"  ".repeat(depth)}}`;
  }

  if (rawType === "ARRAY") {
    return `Array<${describeResponseSchema(node.items, depth)}>`;
  }

  return `${rawType.toLowerCase()}${desc}`;
}

export async function defaultOpenAiCompatibleChatCompletion(params: {
  url: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<string> {
  if (params.signal?.aborted) {
    throw makeAbortError(`ABORTED: Request to ${params.model} cancelled.`);
  }

  const controller = new AbortController();
  const timeoutMs = params.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  const onExternalAbort = () => {
    controller.abort(makeAbortError(`ABORTED: Request to ${params.model} cancelled.`));
  };
  if (params.signal) {
    params.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    controller.abort(new Error(`TIMEOUT: Request to ${params.model} exceeded ${timeoutMs}ms.`));
  }, timeoutMs);

  try {
    const response = await fetch(params.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
        ...params.headers,
      },
      body: JSON.stringify({
        model: params.model,
        messages: [
          { role: "system", content: params.systemInstruction },
          { role: "user", content: params.prompt },
        ],
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text();
      const err = new Error(`HTTP ${response.status}: ${errText}`) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = json.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("MALFORMED_AI_RESPONSE: Provider returned empty or malformed chat completion content.");
    }

    return content.trim();
  } finally {
    clearTimeout(timer);
    if (params.signal) {
      params.signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function executeStructuredGeminiWithFallback<T>(
  options: StructuredAiProviderOptions<T>
): Promise<StructuredAiExecutionResult<T>> {
  const overallStart = Date.now();
  const primaryModel = options.primaryModel ?? getConfiguredGeminiModel();
  const rawSecondary =
    options.secondaryModel !== undefined
      ? options.secondaryModel
      : getConfiguredSecondaryGeminiModel();
  const secondaryModel =
    rawSecondary && rawSecondary !== primaryModel ? rawSecondary : null;

  const groqModel = options.groqModel ?? getConfiguredGroqModel();
  const openrouterModel = options.openrouterModel ?? getConfiguredOpenRouterModel();

  const sleepFn = options.sleepFn ?? defaultSleep;
  const randomFn = options.randomFn ?? Math.random;
  const maxAttemptsPerModel = Math.max(1, options.maxAttemptsPerModel ?? DEFAULT_MAX_ATTEMPTS_PER_MODEL);
  const baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;
  const maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  const totalBudgetMs =
    options.totalBudgetMs === undefined ? DEFAULT_TOTAL_BUDGET_MS : options.totalBudgetMs;
  const signal = options.signal;

  const log =
    options.logger ??
    ((level, msg) => {
      const safe = redactSensitiveText(msg);
      if (level === "error") console.error(safe);
      else console.info(safe);
    });

  const attempts: AiExecutionAttempt[] = [];
  let lastErrorCode: string | undefined;
  let budgetExceeded = false;

  const getRemainingBudgetMs = () => {
    if (!Number.isFinite(totalBudgetMs)) return Infinity;
    return totalBudgetMs - (Date.now() - overallStart);
  };

  const assertNotAborted = () => {
    if (signal?.aborted) {
      throw makeAbortError(`ABORTED: [${options.featureName}] execution cancelled by caller.`);
    }
  };

  assertNotAborted();

  // 1. Gemini Primary & Secondary
  const geminiKeyAvailable =
    options.apiKeyAvailable !== undefined ? options.apiKeyAvailable : hasGeminiApiKey();

  if (geminiKeyAvailable) {
    let client: GeminiClientLike | null = null;
    try {
      client = options.client ?? createGeminiClient();
    } catch (err) {
      log("warn", `[${options.featureName}] Gemini client init failed: ${redactSensitiveText(err)}`);
    }

    if (client) {
      const modelChain: Array<{ target: "primary" | "secondary"; model: string }> = [
        { target: "primary", model: primaryModel },
        ...(secondaryModel ? [{ target: "secondary" as const, model: secondaryModel }] : []),
      ];

      let lastGeminiClassified: ClassifiedAiError | null = null;

      for (const candidate of modelChain) {
        assertNotAborted();
        if (getRemainingBudgetMs() <= 250) {
          budgetExceeded = true;
          lastErrorCode = "BUDGET_EXCEEDED";
          break;
        }

        let retriedCount = 0;
        let modelError: ClassifiedAiError | null = null;
        const modelStart = Date.now();

        for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
          assertNotAborted();
          const remainingMs = getRemainingBudgetMs();
          if (remainingMs <= 250) {
            budgetExceeded = true;
            lastErrorCode = "BUDGET_EXCEEDED";
            modelError = {
              code: "TIMEOUT",
              httpStatus: 504,
              retryable: false,
              permanentAccountOrRequestError: false,
              retryAfterMs: null,
              publicReason: `Execution budget (${totalBudgetMs}ms) exceeded before calling ${candidate.model}.`,
            };
            break;
          }

          const effectiveTimeoutMs = Math.min(timeoutMs, Math.max(250, remainingMs));

          try {
            const config: Record<string, unknown> = {
              systemInstruction: options.systemInstruction,
              responseMimeType: "application/json",
              responseSchema: options.responseSchema,
            };
            if (supportsThinkingLevel(candidate.model)) {
              config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
            }

            const response = await runWithTimeout(
              client.models.generateContent({
                model: candidate.model,
                contents: options.prompt,
                config,
              }),
              effectiveTimeoutMs,
              `Gemini:${candidate.model}`,
              signal
            );

            const rawText = (response.text ?? "").trim();
            const parsed = options.validateAndParse(rawText);

            attempts.push({
              target: candidate.target,
              model: candidate.model,
              succeeded: true,
              durationMs: Date.now() - modelStart,
              retriedCount,
            });

            const source: AiExecutionSource =
              candidate.target === "primary" ? "gemini-primary" : "gemini-secondary";

            const aiMeta: AiExecutionMetadata = {
              source,
              isAiGenerated: true,
              modelUsed: candidate.model,
              primaryModel,
              secondaryModel,
              groqModel,
              openrouterModel,
              fallbackUsed: candidate.target === "secondary",
              fallbackReason:
                candidate.target === "secondary" && lastGeminiClassified
                  ? `Primary Gemini model failed (${lastGeminiClassified.code}); fulfilled by secondary Gemini model.`
                  : undefined,
              durationMs: Date.now() - overallStart,
              attempts,
            };

            recordLastExecution(options.featureName, aiMeta);
            return { data: parsed, aiMeta };
          } catch (err) {
            assertNotAborted();
            const classified = classifyAiError(err, "Gemini");
            modelError = classified;
            lastGeminiClassified = classified;
            lastErrorCode = classified.code;

            log(
              "info",
              `[${options.featureName}] target=${candidate.target} model=${candidate.model} attempt=${attempt}/${maxAttemptsPerModel} code=${classified.code} retryable=${classified.retryable} reason="${classified.publicReason}"`
            );

            const postRemainingMs = getRemainingBudgetMs();
            if (postRemainingMs <= 250) {
              budgetExceeded = true;
              lastErrorCode = "BUDGET_EXCEEDED";
              break;
            }

            if (classified.retryable && attempt < maxAttemptsPerModel && postRemainingMs > 800) {
              retriedCount += 1;
              const rawWaitMs = computeRetryDelayMs(
                attempt,
                classified.retryAfterMs,
                baseBackoffMs,
                maxBackoffMs,
                randomFn
              );
              const waitMs = Math.min(rawWaitMs, Math.max(0, postRemainingMs - 500));
              if (waitMs > 0) {
                await sleepWithSignal(waitMs, sleepFn, signal);
              }
              continue;
            }
            break;
          }
        }

        attempts.push({
          target: candidate.target,
          model: candidate.model,
          succeeded: false,
          errorCode: modelError?.code ?? "GEMINI_REQUEST_FAILED",
          httpStatus: modelError?.httpStatus,
          durationMs: Date.now() - modelStart,
          retriedCount,
        });

        if (modelError?.permanentAccountOrRequestError || budgetExceeded) {
          break;
        }
      }
    }
  }

  const openAiSystemInstruction = [
    options.systemInstruction,
    "",
    "STRICT JSON OUTPUT CONTRACT (return ONLY a single valid JSON object matching these exact field names and types; no markdown fences):",
    describeResponseSchema(options.responseSchema),
  ].join("\n");

  // 2. Groq
  const groqKeyAvailable =
    options.groqApiKeyAvailable !== undefined ? options.groqApiKeyAvailable : hasGroqApiKey();

  if (groqKeyAvailable && !budgetExceeded) {
    assertNotAborted();
    if (getRemainingBudgetMs() <= 250) {
      budgetExceeded = true;
      lastErrorCode = "BUDGET_EXCEEDED";
    } else {
      const groqApiKey = process.env.GROQ_API_KEY?.trim() ?? "";
      const openAiClient = options.openAiClient ?? {
        chatCompletion: defaultOpenAiCompatibleChatCompletion,
      };

      let retriedCount = 0;
      let groqError: ClassifiedAiError | null = null;
      const groqStart = Date.now();

      for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
        assertNotAborted();
        const remainingMs = getRemainingBudgetMs();
        if (remainingMs <= 250) {
          budgetExceeded = true;
          lastErrorCode = "BUDGET_EXCEEDED";
          break;
        }
        const effectiveTimeoutMs = Math.min(timeoutMs, Math.max(250, remainingMs));

        try {
          const rawText = await runWithTimeout(
            openAiClient.chatCompletion({
              url: "https://api.groq.com/openai/v1/chat/completions",
              apiKey: groqApiKey,
              model: groqModel,
              systemInstruction: openAiSystemInstruction,
              prompt: options.prompt,
              timeoutMs: effectiveTimeoutMs,
              signal,
            }),
            effectiveTimeoutMs,
            `Groq:${groqModel}`,
            signal
          );

          const parsed = options.validateAndParse(rawText);

          attempts.push({
            target: "groq",
            model: groqModel,
            succeeded: true,
            durationMs: Date.now() - groqStart,
            retriedCount,
          });

          const aiMeta: AiExecutionMetadata = {
            source: "groq",
            isAiGenerated: true,
            modelUsed: groqModel,
            primaryModel,
            secondaryModel,
            groqModel,
            openrouterModel,
            fallbackUsed: true,
            fallbackReason: "Gemini models unavailable; fulfilled by Groq secondary provider.",
            durationMs: Date.now() - overallStart,
            attempts,
          };

          recordLastExecution(options.featureName, aiMeta);
          return { data: parsed, aiMeta };
        } catch (err) {
          assertNotAborted();
          const classified = classifyAiError(err, "Groq");
          groqError = classified;
          lastErrorCode = classified.code;

          log(
            "info",
            `[${options.featureName}] target=groq model=${groqModel} attempt=${attempt}/${maxAttemptsPerModel} code=${classified.code} retryable=${classified.retryable} reason="${classified.publicReason}"`
          );

          const postRemainingMs = getRemainingBudgetMs();
          if (postRemainingMs <= 250) {
            budgetExceeded = true;
            lastErrorCode = "BUDGET_EXCEEDED";
            break;
          }

          if (classified.retryable && attempt < maxAttemptsPerModel && postRemainingMs > 800) {
            retriedCount += 1;
            const rawWaitMs = computeRetryDelayMs(
              attempt,
              classified.retryAfterMs,
              baseBackoffMs,
              maxBackoffMs,
              randomFn
            );
            const waitMs = Math.min(rawWaitMs, Math.max(0, postRemainingMs - 500));
            if (waitMs > 0) {
              await sleepWithSignal(waitMs, sleepFn, signal);
            }
            continue;
          }
          break;
        }
      }

      attempts.push({
        target: "groq",
        model: groqModel,
        succeeded: false,
        errorCode: groqError?.code ?? "GROQ_REQUEST_FAILED",
        httpStatus: groqError?.httpStatus,
        durationMs: Date.now() - groqStart,
        retriedCount,
      });
    }
  }

  // 3. OpenRouter
  const openrouterKeyAvailable =
    options.openrouterApiKeyAvailable !== undefined
      ? options.openrouterApiKeyAvailable
      : hasOpenRouterApiKey();

  if (openrouterKeyAvailable && !budgetExceeded) {
    assertNotAborted();
    if (getRemainingBudgetMs() <= 250) {
      budgetExceeded = true;
      lastErrorCode = "BUDGET_EXCEEDED";
    } else {
      const openrouterApiKey = process.env.OPENROUTER_API_KEY?.trim() ?? "";
      const openAiClient = options.openAiClient ?? {
        chatCompletion: defaultOpenAiCompatibleChatCompletion,
      };

      const appUrl = process.env.APP_URL?.trim() || "https://careeros.app";
      let retriedCount = 0;
      let openrouterError: ClassifiedAiError | null = null;
      const orStart = Date.now();

      for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
        assertNotAborted();
        const remainingMs = getRemainingBudgetMs();
        if (remainingMs <= 250) {
          budgetExceeded = true;
          lastErrorCode = "BUDGET_EXCEEDED";
          break;
        }
        const effectiveTimeoutMs = Math.min(timeoutMs, Math.max(250, remainingMs));

        try {
          const rawText = await runWithTimeout(
            openAiClient.chatCompletion({
              url: "https://openrouter.ai/api/v1/chat/completions",
              apiKey: openrouterApiKey,
              model: openrouterModel,
              systemInstruction: openAiSystemInstruction,
              prompt: options.prompt,
              headers: {
                "HTTP-Referer": appUrl,
                "X-Title": "Utkarsh CareerOS",
              },
              timeoutMs: effectiveTimeoutMs,
              signal,
            }),
            effectiveTimeoutMs,
            `OpenRouter:${openrouterModel}`,
            signal
          );

          const parsed = options.validateAndParse(rawText);

          attempts.push({
            target: "openrouter",
            model: openrouterModel,
            succeeded: true,
            durationMs: Date.now() - orStart,
            retriedCount,
          });

          const aiMeta: AiExecutionMetadata = {
            source: "openrouter",
            isAiGenerated: true,
            modelUsed: openrouterModel,
            primaryModel,
            secondaryModel,
            groqModel,
            openrouterModel,
            fallbackUsed: true,
            fallbackReason: "Gemini and Groq unavailable; fulfilled by OpenRouter tertiary provider.",
            durationMs: Date.now() - overallStart,
            attempts,
          };

          recordLastExecution(options.featureName, aiMeta);
          return { data: parsed, aiMeta };
        } catch (err) {
          assertNotAborted();
          const classified = classifyAiError(err, "OpenRouter");
          openrouterError = classified;
          lastErrorCode = classified.code;

          log(
            "info",
            `[${options.featureName}] target=openrouter model=${openrouterModel} attempt=${attempt}/${maxAttemptsPerModel} code=${classified.code} retryable=${classified.retryable} reason="${classified.publicReason}"`
          );

          const postRemainingMs = getRemainingBudgetMs();
          if (postRemainingMs <= 250) {
            budgetExceeded = true;
            lastErrorCode = "BUDGET_EXCEEDED";
            break;
          }

          if (classified.retryable && attempt < maxAttemptsPerModel && postRemainingMs > 800) {
            retriedCount += 1;
            const rawWaitMs = computeRetryDelayMs(
              attempt,
              classified.retryAfterMs,
              baseBackoffMs,
              maxBackoffMs,
              randomFn
            );
            const waitMs = Math.min(rawWaitMs, Math.max(0, postRemainingMs - 500));
            if (waitMs > 0) {
              await sleepWithSignal(waitMs, sleepFn, signal);
            }
            continue;
          }
          break;
        }
      }

      attempts.push({
        target: "openrouter",
        model: openrouterModel,
        succeeded: false,
        errorCode: openrouterError?.code ?? "OPENROUTER_REQUEST_FAILED",
        httpStatus: openrouterError?.httpStatus,
        durationMs: Date.now() - orStart,
        retriedCount,
      });
    }
  }

  // 4. Deterministic Rule-Based Fallback
  const fallbackReason = budgetExceeded
    ? `AI provider execution budget (${totalBudgetMs}ms) timed out before completion. Using deterministic rule-based guidance (Not AI-generated).`
    : "All configured AI model providers (Gemini, Groq, OpenRouter) were unavailable or unconfigured. Using deterministic rule-based guidance (Not AI-generated).";

  attempts.push({
    target: "rule-based-fallback",
    model: null,
    succeeded: true,
  });

  const aiMeta: AiExecutionMetadata = {
    source: "rule-based-fallback",
    isAiGenerated: false,
    modelUsed: null,
    primaryModel,
    secondaryModel,
    groqModel,
    openrouterModel,
    fallbackUsed: true,
    fallbackReason,
    durationMs: Date.now() - overallStart,
    attempts,
  };

  recordLastExecution(options.featureName, aiMeta, lastErrorCode ?? "NO_AI_PROVIDER_AVAILABLE");
  return {
    data: options.buildRuleBasedFallback(fallbackReason),
    aiMeta,
  };
}
