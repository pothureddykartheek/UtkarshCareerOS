import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
export const DEFAULT_SECONDARY_GEMINI_MODEL = "gemini-3.5-flash-lite";

const DEPRECATED_OR_UNSUPPORTED_MODELS = new Set([
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-pro",
  "gemini-2.0-flash",
  "gemini-2.0-pro",
  "gemini-2.0-flash-thinking",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
]);

export interface GeminiVerificationResult {
  ok: boolean;
  model: string;
  secondaryModel: string | null;
  latencyMs: number;
  responsePreview?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface DualGeminiVerificationResult {
  ok: boolean;
  primary: GeminiVerificationResult;
  secondary: GeminiVerificationResult | null;
}

export function getConfiguredGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && configured.length > 0 && !DEPRECATED_OR_UNSUPPORTED_MODELS.has(configured.toLowerCase())) {
    return configured;
  }
  return DEFAULT_GEMINI_MODEL;
}

export function getConfiguredSecondaryGeminiModel(): string | null {
  const envConfigured =
    process.env.GEMINI_SECONDARY_MODEL?.trim() ??
    process.env.GEMINI_FALLBACK_MODEL?.trim();

  const primary = getConfiguredGeminiModel();

  if (envConfigured !== undefined) {
    const lower = envConfigured.toLowerCase();
    if (lower === "none" || lower === "off" || lower === "disabled") {
      return null;
    }
    if (envConfigured !== "" && !DEPRECATED_OR_UNSUPPORTED_MODELS.has(lower)) {
      return envConfigured === primary ? null : envConfigured;
    }
  }

  return DEFAULT_SECONDARY_GEMINI_MODEL === primary ? null : DEFAULT_SECONDARY_GEMINI_MODEL;
}

export function supportsThinkingLevel(model: string): boolean {
  return /^gemini-(?:3|4)(?:[.-]|$)/i.test(model.trim());
}

export function hasGeminiApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 0 && key !== "MY_GEMINI_API_KEY");
}

export function hasGroqApiKey(): boolean {
  const key = process.env.GROQ_API_KEY?.trim();
  return Boolean(key && key.length > 0 && key !== "MY_GROQ_API_KEY");
}

export function getConfiguredGroqModel(): string {
  const configured = process.env.GROQ_MODEL?.trim();
  return configured && configured.length > 0 ? configured : "llama-3.3-70b-versatile";
}

export function hasOpenRouterApiKey(): boolean {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  return Boolean(key && key.length > 0 && key !== "MY_OPENROUTER_API_KEY");
}

export function getConfiguredOpenRouterModel(): string {
  const configured = process.env.OPENROUTER_MODEL?.trim();
  return configured && configured.length > 0 ? configured : "meta-llama/llama-3.3-70b-instruct";
}

export function getAiProvidersStatusSnapshot(): {
  geminiConfigured: boolean;
  geminiPrimaryModel: string;
  geminiSecondaryModel: string | null;
  groqConfigured: boolean;
  groqModel: string;
  openrouterConfigured: boolean;
  openrouterModel: string;
  configuredProvidersCount: number;
} {
  const geminiConfigured = hasGeminiApiKey();
  const groqConfigured = hasGroqApiKey();
  const openrouterConfigured = hasOpenRouterApiKey();
  return {
    geminiConfigured,
    geminiPrimaryModel: getConfiguredGeminiModel(),
    geminiSecondaryModel: getConfiguredSecondaryGeminiModel(),
    groqConfigured,
    groqModel: getConfiguredGroqModel(),
    openrouterConfigured,
    openrouterModel: getConfiguredOpenRouterModel(),
    configuredProvidersCount:
      Number(geminiConfigured) + Number(groqConfigured) + Number(openrouterConfigured),
  };
}

/**
 * Redacts Google API keys (`AIza...`), Groq keys (`gsk_...`), OpenRouter keys (`or-v1-...`),
 * bearer tokens, key query parameters, and configured secrets from logs and error text.
 */
export function redactSensitiveText(input: unknown, extraSecrets: readonly string[] = []): string {
  let text = "";
  if (input instanceof Error) {
    const errMeta = input as Error & {
      code?: unknown;
      status?: unknown;
      statusCode?: unknown;
    };
    const metaTags: string[] = [];
    if (typeof errMeta.code === "string" || typeof errMeta.code === "number") {
      metaTags.push(`code=${String(errMeta.code)}`);
    }
    const statusVal = errMeta.status ?? errMeta.statusCode;
    if (typeof statusVal === "number" || typeof statusVal === "string") {
      metaTags.push(`status=${String(statusVal)}`);
    }
    const suffix = metaTags.length > 0 ? ` [${metaTags.join(" ")}]` : "";
    text = `${input.name}: ${input.message}${suffix}`;
  } else {
    text = String(input ?? "");
  }
  if (!text) return "";

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();

  const secrets = [
    ...extraSecrets,
    ...(geminiKey && geminiKey !== "MY_GEMINI_API_KEY" ? [geminiKey] : []),
    ...(groqKey && groqKey !== "MY_GROQ_API_KEY" ? [groqKey] : []),
    ...(openrouterKey && openrouterKey !== "MY_OPENROUTER_API_KEY" ? [openrouterKey] : []),
  ].filter((s) => typeof s === "string" && s.length >= 6);

  for (const secret of secrets) {
    text = text.split(secret).join("[REDACTED]");
  }

  text = text
    .replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, "[REDACTED_API_KEY]")
    .replace(/\bgsk_[0-9A-Za-z]{20,}\b/g, "[REDACTED_GROQ_KEY]")
    .replace(/\bor-v1-[0-9a-f]{40,}\b/gi, "[REDACTED_OPENROUTER_KEY]")
    .replace(/(\bBearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1[REDACTED_TOKEN]")
    .replace(/([?&](?:key|api_key|apiKey|token)=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/((?:apiKey|api_key|GEMINI_API_KEY|GROQ_API_KEY|OPENROUTER_API_KEY)\s*[:=]\s*["']?)[^\s"',;}]+/gi, "$1[REDACTED]");

  return text;
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function sanitizeErrorMessage(
  err: unknown,
  targetModel: string
): { code: string; message: string } {
  const raw = redactSensitiveText(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const code = statusMatch ? `HTTP_${statusMatch[1]}` : "GEMINI_REQUEST_FAILED";

  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return {
      code: "MISSING_API_KEY",
      message: "Server GEMINI_API_KEY is missing. Configure it in Settings > Secrets.",
    };
  }
  if (raw.includes("API_KEY_INVALID") || (/\b400\b/.test(raw) && raw.toLowerCase().includes("api key"))) {
    return {
      code: "API_KEY_INVALID",
      message: "Server Gemini API key was rejected. Verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || /\b403\b/.test(raw)) {
    return {
      code: "PERMISSION_DENIED",
      message: "Gemini API access denied. Check API key permissions in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || /\b429\b/.test(raw)) {
    return {
      code: "RESOURCE_EXHAUSTED",
      message: `Gemini API quota exceeded (429) for '${targetModel}'. Retry shortly or check billing quota.`,
    };
  }
  if (raw.includes("NOT_FOUND") || /\b404\b/.test(raw)) {
    return {
      code: "MODEL_NOT_FOUND",
      message: `Requested Gemini model '${targetModel}' was not found or is unsupported.`,
    };
  }
  if (raw.includes("UNAVAILABLE") || /\b503\b/.test(raw)) {
    return {
      code: "SERVICE_UNAVAILABLE",
      message: `Gemini API is temporarily unavailable (503) for '${targetModel}'. Retry in a moment.`,
    };
  }
  if (raw.includes("TIMEOUT") || raw.toLowerCase().includes("timed out")) {
    return {
      code: "TIMEOUT",
      message: `Gemini API request timed out for '${targetModel}'. Check model latency or try secondary fallback.`,
    };
  }

  return {
    code,
    message: "Unable to complete Gemini API verification request.",
  };
}

function isTransientError(err: unknown): boolean {
  const raw = redactSensitiveText(err);
  if (/GenerateRequestsPerDay|RequestsPerDay|requests per day/i.test(raw)) {
    return false;
  }
  return raw.includes("503") || raw.includes("UNAVAILABLE") || raw.includes("429");
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function verifyGeminiConnectivity(
  targetModel?: string
): Promise<GeminiVerificationResult> {
  const model = targetModel?.trim() || getConfiguredGeminiModel();
  const secondaryModel = getConfiguredSecondaryGeminiModel();
  const startedAt = Date.now();

  if (!hasGeminiApiKey()) {
    return {
      ok: false,
      model,
      secondaryModel,
      latencyMs: Date.now() - startedAt,
      errorCode: "MISSING_API_KEY",
      errorMessage: "Server GEMINI_API_KEY is not configured.",
    };
  }

  const ai = createGeminiClient();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: "Respond with exactly one word: READY",
          config: supportsThinkingLevel(model)
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : undefined,
        }),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`TIMEOUT: Gemini connectivity check timed out after 15000ms for '${model}'.`));
          }, 15_000);
        }),
      ]);

      const text = (response.text ?? "").trim();
      return {
        ok: text.length > 0,
        model,
        secondaryModel,
        latencyMs: Date.now() - startedAt,
        responsePreview: text.slice(0, 40),
      };
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientError(err)) {
        await sleep(400 * attempt);
        continue;
      }
      break;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const sanitized = sanitizeErrorMessage(lastError, model);
  console.info(`[Gemini check] model=${model} code=${sanitized.code}`);
  return {
    ok: false,
    model,
    secondaryModel,
    latencyMs: Date.now() - startedAt,
    errorCode: sanitized.code,
    errorMessage: sanitized.message,
  };
}

export async function listAvailableTextModels(): Promise<string[]> {
  if (!hasGeminiApiKey()) return [];
  try {
    const ai = createGeminiClient();
    const pager = await ai.models.list({ config: { pageSize: 50 } });
    const names: string[] = [];
    for await (const m of pager) {
      if (m.name && Array.isArray(m.supportedActions) && m.supportedActions.includes("generateContent")) {
        names.push(m.name.replace(/^models\//, ""));
      } else if (m.name) {
        names.push(m.name.replace(/^models\//, ""));
      }
      if (names.length >= 30) break;
    }
    return names;
  } catch {
    return [];
  }
}

export async function verifyAllConfiguredGeminiModels(): Promise<
  DualGeminiVerificationResult & { availableModels?: string[] }
> {
  const primaryModel = getConfiguredGeminiModel();
  const secondaryModel = getConfiguredSecondaryGeminiModel();

  const primary = await verifyGeminiConnectivity(primaryModel);
  const secondary = secondaryModel ? await verifyGeminiConnectivity(secondaryModel) : null;
  const availableModels = await listAvailableTextModels();

  return {
    ok: primary.ok || Boolean(secondary?.ok),
    primary,
    secondary,
    availableModels,
  };
}
