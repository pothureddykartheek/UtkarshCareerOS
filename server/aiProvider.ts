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
  retryable: boolean;
  permanentAccountOrRequestError: boolean;
  retryAfterMs: number | null;
  publicReason: string;
}

const DEFAULT_BASE_BACKOFF_MS = 450;
const DEFAULT_MAX_BACKOFF_MS = 4500;
const DEFAULT_MAX_ATTEMPTS_PER_MODEL = 2;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

export function classifyAiError(err: unknown, providerName = "AI"): ClassifiedAiError {
  const safeMsg = redactSensitiveText(err);
  const lower = safeMsg.toLowerCase();
  const retryAfterMs = extractRetryAfterMs(err);

  if (
    safeMsg.includes("API_KEY_INVALID") ||
    /\b(401|403)\b/.test(safeMsg) ||
    lower.includes("unauthorized") ||
    lower.includes("forbidden") ||
    lower.includes("api key") ||
    lower.includes("invalid key") ||
    safeMsg.includes("is not configured")
  ) {
    return {
      code: "API_KEY_INVALID",
      retryable: false,
      permanentAccountOrRequestError: true,
      retryAfterMs: null,
      publicReason: `${providerName} API key was rejected, missing, or unauthorized.`,
    };
  }

  if (safeMsg.includes("NOT_FOUND") || /\b404\b/.test(safeMsg)) {
    return {
      code: "MODEL_NOT_FOUND",
      retryable: false,
      permanentAccountOrRequestError: false,
      retryAfterMs: null,
      publicReason: `Requested ${providerName} model was not found or is unsupported.`,
    };
  }

  if (safeMsg.includes("MALFORMED_AI_RESPONSE")) {
    return {
      code: "MALFORMED_AI_RESPONSE",
      retryable: true,
      permanentAccountOrRequestError: false,
      retryAfterMs: null,
      publicReason: `${providerName} returned an incomplete or malformed structured response.`,
    };
  }

  if (safeMsg.includes("RESOURCE_EXHAUSTED") || /\b429\b/.test(safeMsg)) {
    const isDailyQuota =
      /GenerateRequestsPerDay|RequestsPerDay|requests per day|free_tier_requests|quota exceeded/i.test(
        safeMsg
      ) || (retryAfterMs !== null && retryAfterMs > 60_000);

    return {
      code: "RESOURCE_EXHAUSTED",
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
    /\b503\b/.test(safeMsg) ||
    /\b502\b/.test(safeMsg) ||
    /\b504\b/.test(safeMsg) ||
    /\b500\b/.test(safeMsg) ||
    lower.includes("etimedout") ||
    lower.includes("econnreset") ||
    lower.includes("fetch failed")
  ) {
    return {
      code: "SERVICE_UNAVAILABLE",
      retryable: true,
      permanentAccountOrRequestError: false,
      retryAfterMs,
      publicReason: `${providerName} service was temporarily unavailable.`,
    };
  }

  return {
    code: "AI_REQUEST_FAILED",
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

export async function defaultOpenAiCompatibleChatCompletion(params: {
  url: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  headers?: Record<string, string>;
}): Promise<string> {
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
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`HTTP ${response.status}: ${errText}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = json.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Provider returned empty or malformed chat completion content.");
  }

  return content.trim();
}

export async function executeStructuredGeminiWithFallback<T>(
  options: StructuredAiProviderOptions<T>
): Promise<StructuredAiExecutionResult<T>> {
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

  const log =
    options.logger ??
    ((level, msg) => {
      const safe = redactSensitiveText(msg);
      if (level === "error") console.error(safe);
      else console.info(safe);
    });

  const attempts: AiExecutionAttempt[] = [];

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
        let retriedCount = 0;
        let modelError: ClassifiedAiError | null = null;

        for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
          try {
            const config: Record<string, unknown> = {
              systemInstruction: options.systemInstruction,
              responseMimeType: "application/json",
              responseSchema: options.responseSchema,
            };
            if (supportsThinkingLevel(candidate.model)) {
              config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
            }

            const response = await client.models.generateContent({
              model: candidate.model,
              contents: options.prompt,
              config,
            });

            const rawText = (response.text ?? "").trim();
            const parsed = options.validateAndParse(rawText);

            attempts.push({
              target: candidate.target,
              model: candidate.model,
              succeeded: true,
              retriedCount,
            });

            const source: AiExecutionSource =
              candidate.target === "primary" ? "gemini-primary" : "gemini-secondary";

            return {
              data: parsed,
              aiMeta: {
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
                attempts,
              },
            };
          } catch (err) {
            const classified = classifyAiError(err, "Gemini");
            modelError = classified;
            lastGeminiClassified = classified;

            log(
              "info",
              `[${options.featureName}] target=${candidate.target} model=${candidate.model} attempt=${attempt}/${maxAttemptsPerModel} code=${classified.code} retryable=${classified.retryable} reason="${classified.publicReason}"`
            );

            if (classified.retryable && attempt < maxAttemptsPerModel) {
              retriedCount += 1;
              const waitMs = computeRetryDelayMs(
                attempt,
                classified.retryAfterMs,
                baseBackoffMs,
                maxBackoffMs,
                randomFn
              );
              if (waitMs > 0) {
                await sleepFn(waitMs);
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
          retriedCount,
        });

        if (modelError?.permanentAccountOrRequestError) {
          break;
        }
      }
    }
  }

  // 2. Groq
  const groqKeyAvailable =
    options.groqApiKeyAvailable !== undefined ? options.groqApiKeyAvailable : hasGroqApiKey();

  if (groqKeyAvailable) {
    const groqApiKey = process.env.GROQ_API_KEY?.trim() ?? "";
    const openAiClient = options.openAiClient ?? {
      chatCompletion: defaultOpenAiCompatibleChatCompletion,
    };

    let retriedCount = 0;
    let groqError: ClassifiedAiError | null = null;

    for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
      try {
        const rawText = await openAiClient.chatCompletion({
          url: "https://api.groq.com/openai/v1/chat/completions",
          apiKey: groqApiKey,
          model: groqModel,
          systemInstruction: options.systemInstruction,
          prompt: options.prompt,
        });

        const parsed = options.validateAndParse(rawText);

        attempts.push({
          target: "groq",
          model: groqModel,
          succeeded: true,
          retriedCount,
        });

        return {
          data: parsed,
          aiMeta: {
            source: "groq",
            isAiGenerated: true,
            modelUsed: groqModel,
            primaryModel,
            secondaryModel,
            groqModel,
            openrouterModel,
            fallbackUsed: true,
            fallbackReason: "Gemini models unavailable; fulfilled by Groq secondary provider.",
            attempts,
          },
        };
      } catch (err) {
        const classified = classifyAiError(err, "Groq");
        groqError = classified;

        log(
          "info",
          `[${options.featureName}] target=groq model=${groqModel} attempt=${attempt}/${maxAttemptsPerModel} code=${classified.code} retryable=${classified.retryable} reason="${classified.publicReason}"`
        );

        if (classified.retryable && attempt < maxAttemptsPerModel) {
          retriedCount += 1;
          const waitMs = computeRetryDelayMs(
            attempt,
            classified.retryAfterMs,
            baseBackoffMs,
            maxBackoffMs,
            randomFn
          );
          if (waitMs > 0) {
            await sleepFn(waitMs);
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
      retriedCount,
    });
  }

  // 3. OpenRouter
  const openrouterKeyAvailable =
    options.openrouterApiKeyAvailable !== undefined
      ? options.openrouterApiKeyAvailable
      : hasOpenRouterApiKey();

  if (openrouterKeyAvailable) {
    const openrouterApiKey = process.env.OPENROUTER_API_KEY?.trim() ?? "";
    const openAiClient = options.openAiClient ?? {
      chatCompletion: defaultOpenAiCompatibleChatCompletion,
    };

    const appUrl = process.env.APP_URL?.trim() || "https://careeros.app";
    let retriedCount = 0;
    let openrouterError: ClassifiedAiError | null = null;

    for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt++) {
      try {
        const rawText = await openAiClient.chatCompletion({
          url: "https://openrouter.ai/api/v1/chat/completions",
          apiKey: openrouterApiKey,
          model: openrouterModel,
          systemInstruction: options.systemInstruction,
          prompt: options.prompt,
          headers: {
            "HTTP-Referer": appUrl,
            "X-Title": "CareerOS",
          },
        });

        const parsed = options.validateAndParse(rawText);

        attempts.push({
          target: "openrouter",
          model: openrouterModel,
          succeeded: true,
          retriedCount,
        });

        return {
          data: parsed,
          aiMeta: {
            source: "openrouter",
            isAiGenerated: true,
            modelUsed: openrouterModel,
            primaryModel,
            secondaryModel,
            groqModel,
            openrouterModel,
            fallbackUsed: true,
            fallbackReason: "Gemini and Groq unavailable; fulfilled by OpenRouter tertiary provider.",
            attempts,
          },
        };
      } catch (err) {
        const classified = classifyAiError(err, "OpenRouter");
        openrouterError = classified;

        log(
          "info",
          `[${options.featureName}] target=openrouter model=${openrouterModel} attempt=${attempt}/${maxAttemptsPerModel} code=${classified.code} retryable=${classified.retryable} reason="${classified.publicReason}"`
        );

        if (classified.retryable && attempt < maxAttemptsPerModel) {
          retriedCount += 1;
          const waitMs = computeRetryDelayMs(
            attempt,
            classified.retryAfterMs,
            baseBackoffMs,
            maxBackoffMs,
            randomFn
          );
          if (waitMs > 0) {
            await sleepFn(waitMs);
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
      retriedCount,
    });
  }

  // 4. Deterministic Rule-Based Fallback
  const fallbackReason =
    "All configured AI model providers (Gemini, Groq, OpenRouter) were unavailable or unconfigured. Using deterministic rule-based guidance.";

  attempts.push({
    target: "rule-based-fallback",
    model: null,
    succeeded: true,
  });

  return {
    data: options.buildRuleBasedFallback(fallbackReason),
    aiMeta: {
      source: "rule-based-fallback",
      isAiGenerated: false,
      modelUsed: null,
      primaryModel,
      secondaryModel,
      groqModel,
      openrouterModel,
      fallbackUsed: true,
      fallbackReason,
      attempts,
    },
  };
}
