export type AiActionKey =
  | "recommend"
  | "compare"
  | "skill-gaps"
  | "roadmap"
  | "learn-plan"
  | "agent"
  | "assessment"
  | "ai-status"
  | "opportunities";

export interface AiRequestErrorInit {
  message: string;
  code: string;
  statusCode?: number;
  isTimeout?: boolean;
  isAborted?: boolean;
  retryable?: boolean;
  payload?: unknown;
}

export class AiRequestError extends Error {
  readonly code: string;
  readonly statusCode?: number;
  readonly isTimeout: boolean;
  readonly isAborted: boolean;
  readonly retryable: boolean;
  readonly payload?: unknown;

  constructor(init: AiRequestErrorInit) {
    super(init.message);
    this.name = "AiRequestError";
    this.code = init.code;
    this.statusCode = init.statusCode;
    this.isTimeout = Boolean(init.isTimeout);
    this.isAborted = Boolean(init.isAborted);
    this.retryable = init.retryable ?? true;
    this.payload = init.payload;
  }
}

export function isAiRequestCancelledError(err: unknown): boolean {
  return err instanceof AiRequestError && err.isAborted;
}

export function isAiRequestTimeoutError(err: unknown): boolean {
  return err instanceof AiRequestError && err.isTimeout;
}

export function formatAiActionError(err: unknown, fallbackMessage: string): string {
  if (err instanceof AiRequestError) {
    return err.message;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallbackMessage;
}

export interface ExecuteAiFetchOptions<T> {
  method?: "GET" | "POST";
  body?: unknown;
  timeoutMs: number;
  signal?: AbortSignal;
  fallbackError: string;
  fetchFn?: typeof fetch;
  validatePayload?: (payload: unknown, response: Response) => string | null;
}

export async function executeAiFetchJson<T>(
  url: string,
  options: ExecuteAiFetchOptions<T>
): Promise<T> {
  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    throw new AiRequestError({
      message: `${options.fallbackError}: fetch API is unavailable in this environment.`,
      code: "FETCH_UNAVAILABLE",
      retryable: false,
    });
  }

  if (options.signal?.aborted) {
    throw new AiRequestError({
      message: "Request was cancelled before starting.",
      code: "REQUEST_CANCELLED",
      isAborted: true,
      retryable: true,
    });
  }

  const controller = new AbortController();
  let didTimeout = false;

  const onExternalAbort = () => {
    controller.abort(new Error("Request cancelled by user."));
  };

  if (options.signal) {
    options.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timeoutMs = Math.max(100, options.timeoutMs);
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort(new Error(`Request timed out after ${timeoutMs}ms.`));
  }, timeoutMs);

  try {
    const method = options.method ?? "POST";
    const init: RequestInit = {
      method,
      signal: controller.signal,
    };

    if (options.body !== undefined && method !== "GET") {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(options.body);
    }

    const res = await fetchFn(url, init);
    const rawText = await res.text();

    if (!rawText.trim()) {
      throw new AiRequestError({
        message: `${options.fallbackError} (empty response, HTTP ${res.status}).`,
        code: "EMPTY_RESPONSE",
        statusCode: res.status,
        retryable: res.status >= 500 || res.status === 429,
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const contentType = res.headers.get("content-type") ?? "";
      const looksLikeHtml = /^\s*</.test(rawText) || contentType.includes("text/html");
      throw new AiRequestError({
        message: looksLikeHtml
          ? `CareerOS API returned HTML instead of JSON (HTTP ${res.status}). Please retry in a moment.`
          : `${options.fallbackError} (invalid JSON response, HTTP ${res.status}).`,
        code: looksLikeHtml ? "HTML_RESPONSE" : "INVALID_JSON",
        statusCode: res.status,
        retryable: true,
      });
    }

    const payloadObj =
      parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;

    if (!res.ok) {
      const serverErr =
        typeof payloadObj?.error === "string" && payloadObj.error.trim()
          ? payloadObj.error.trim()
          : options.fallbackError;
      const details = Array.isArray(payloadObj?.details)
        ? payloadObj.details.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
        : [];
      const detailSuffix = details.length > 0 ? ` (${details.join(" ")})` : "";
      const errorCode =
        typeof payloadObj?.errorCode === "string" && payloadObj.errorCode.trim()
          ? payloadObj.errorCode.trim()
          : res.status === 504
            ? "UPSTREAM_TIMEOUT"
            : `HTTP_${res.status}`;

      throw new AiRequestError({
        message: `${serverErr}${detailSuffix}`,
        code: errorCode,
        statusCode: res.status,
        isTimeout: res.status === 504 || errorCode === "TIMEOUT" || errorCode === "UPSTREAM_TIMEOUT",
        retryable: res.status >= 500 || res.status === 429 || res.status === 408,
        payload: parsed,
      });
    }

    if (options.validatePayload) {
      const validationMessage = options.validatePayload(parsed, res);
      if (validationMessage) {
        throw new AiRequestError({
          message: validationMessage,
          code: "MALFORMED_PAYLOAD",
          statusCode: res.status,
          retryable: true,
          payload: parsed,
        });
      }
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof AiRequestError) {
      throw err;
    }

    if (didTimeout) {
      const secs = Math.max(1, Math.round(timeoutMs / 1000));
      throw new AiRequestError({
        message: `${options.fallbackError}: request timed out after ${secs} seconds. Please retry.`,
        code: "REQUEST_TIMEOUT",
        statusCode: 504,
        isTimeout: true,
        retryable: true,
      });
    }

    const errName = err instanceof Error ? err.name : "";
    if (options.signal?.aborted || errName === "AbortError") {
      throw new AiRequestError({
        message: "Request was cancelled.",
        code: "REQUEST_CANCELLED",
        isAborted: true,
        retryable: true,
      });
    }

    const rawMsg =
      err instanceof Error && err.message.trim() ? err.message.trim() : "Network connection failed.";
    throw new AiRequestError({
      message: `${options.fallbackError}: ${rawMsg}`,
      code: "NETWORK_ERROR",
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

interface ActiveRequestEntry {
  requestId: number;
  controller: AbortController;
}

export class AiInFlightRegistry {
  private readonly active = new Map<AiActionKey, ActiveRequestEntry>();
  private nextRequestId = 1;

  isInFlight(key: AiActionKey): boolean {
    return this.active.has(key);
  }

  begin(
    key: AiActionKey
  ): { started: true; requestId: number; controller: AbortController } | { started: false } {
    if (this.active.has(key)) {
      return { started: false };
    }
    const requestId = this.nextRequestId++;
    const controller = new AbortController();
    this.active.set(key, { requestId, controller });
    return { started: true, requestId, controller };
  }

  isCurrent(key: AiActionKey, requestId: number): boolean {
    return this.active.get(key)?.requestId === requestId;
  }

  finish(key: AiActionKey, requestId: number): boolean {
    const current = this.active.get(key);
    if (!current || current.requestId !== requestId) {
      return false;
    }
    this.active.delete(key);
    return true;
  }

  cancel(key: AiActionKey): boolean {
    const current = this.active.get(key);
    if (!current) {
      return false;
    }
    this.active.delete(key);
    current.controller.abort(new Error(`Cancelled action '${key}'.`));
    return true;
  }

  cancelAll(): void {
    for (const [key, entry] of this.active.entries()) {
      this.active.delete(key);
      entry.controller.abort(new Error(`Aborted action '${key}' on cleanup.`));
    }
  }
}
