import "dotenv/config";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import {
  getAiProvidersStatusSnapshot,
  getConfiguredGeminiModel,
  getConfiguredSecondaryGeminiModel,
  hasGeminiApiKey,
  redactSensitiveText,
  verifyAllConfiguredGeminiModels,
  verifyGeminiConnectivity,
} from "./server/geminiClient.ts";
import { getLastAiExecutionSnapshot } from "./server/aiProvider.ts";
import { isPlainObject } from "./server/aiSchemas.ts";
import {
  DiscoverUpstreamError,
  DiscoverValidationError,
  generateCareerAgentReply,
  generateCareerComparison,
  generateCareerRecommendations,
  generateCareerRoadmap,
  generateLearningPlan,
  generateSkillGapReport,
  validateAgentRequest,
  validateCompareRequest,
  validateLearningPlanRequest,
  validateRecommendProfileInput,
  validateRoadmapRequest,
  validateSkillGapRequest,
} from "./server/discoverService.ts";
import { CURATED_LEARNING_CATALOG } from "./src/data/learningCatalog.ts";
import { OPPORTUNITIES_CATALOG } from "./src/data/opportunitiesCatalog.ts";
import { validateLearningCatalog } from "./src/domain/catalogValidation.ts";
import {
  filterOpportunities,
  validateOpportunitiesCatalog,
} from "./src/domain/opportunityValidation.ts";
import type { OpportunityCategory, OpportunityVerificationStatus } from "./src/domain/types.ts";
import { executeMultiAgentAssessment } from "./server/multiAgent/orchestrator.ts";

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const distIndexPath = path.resolve(process.cwd(), "dist", "index.html");
const isDevMode =
  process.env.CAREEROS_MODE === "development" ||
  (process.env.NODE_ENV !== "production" && !fs.existsSync(distIndexPath));

function createRequestAbortSignal(res: Response): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) {
      controller.abort(new Error("Client closed HTTP connection."));
    }
  };
  res.on("close", onClose);
  return {
    signal: controller.signal,
    cleanup: () => res.off("close", onClose),
  };
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const obj = err as { code?: unknown; name?: unknown };
  return obj.code === "ABORTED" || obj.name === "AbortError";
}

function sendApiError(res: Response, routeLabel: string, err: unknown, fallbackMsg: string): void {
  if (res.headersSent || res.writableEnded) {
    return;
  }
  if (isAbortError(err)) {
    res.status(499).json({
      errorCode: "REQUEST_CANCELLED",
      error: "Request was cancelled before completion.",
    });
    return;
  }
  if (err instanceof DiscoverValidationError) {
    res.status(400).json({
      errorCode: "VALIDATION_ERROR",
      error: err.message,
      details: err.details,
    });
    return;
  }
  if (err instanceof DiscoverUpstreamError) {
    res.status(err.statusCode).json({
      errorCode: err.code,
      error: redactSensitiveText(err.message),
    });
    return;
  }
  console.error(`[${routeLabel}] Unexpected error:`, redactSensitiveText(err));
  res.status(500).json({
    errorCode: "INTERNAL_ERROR",
    error: fallbackMsg,
  });
}

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
function rateLimiter(limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let record = rateLimitMap.get(ip);
    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs };
      rateLimitMap.set(ip, record);
    } else {
      record.count++;
      if (record.count > limit) {
        res.status(429).json({
          errorCode: "RATE_LIMIT_EXCEEDED",
          error: "Too many requests. Please slow down and try again in a moment.",
        });
        return;
      }
    }
    next();
  };
}

async function createServer() {
  const app = express();
  app.disable("x-powered-by");

  app.use(express.json({ limit: "1mb" }));

  // CORS middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  // Secure HTTP Headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("X-XSS-Protection", "0");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https:;"
    );
    next();
  });

  // Global API rate limiter (60 req / min)
  app.use("/api/", rateLimiter(60, 60_000));

  // Stricter rate limiter for AI generation endpoints (20 req / min)
  app.use(
    ["/api/discover/", "/api/roadmap/", "/api/learn/", "/api/agent/", "/api/assessment/"],
    rateLimiter(20, 60_000)
  );

  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({
      status: "ok",
      service: "careeros",
      mode: isDevMode ? "development" : "production",
      cloudRunReady: true,
      gemini: {
        keyConfigured: hasGeminiApiKey(),
        model: getConfiguredGeminiModel(),
        secondaryModel: getConfiguredSecondaryGeminiModel(),
      },
      catalog: {
        entries: CURATED_LEARNING_CATALOG.length,
        valid: validateLearningCatalog().valid,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/health/gemini", async (req: Request, res: Response) => {
    try {
      const requestedModel =
        typeof req.query.model === "string" && req.query.model.trim()
          ? req.query.model.trim()
          : null;
      if (requestedModel) {
        const single = await verifyGeminiConnectivity(requestedModel);
        res.status(single.ok ? 200 : single.errorCode === "RESOURCE_EXHAUSTED" ? 429 : 404).json(single);
        return;
      }

      const result = await verifyAllConfiguredGeminiModels();
      if (!result.ok) {
        const primaryCode = result.primary.errorCode;
        const status =
          primaryCode === "RESOURCE_EXHAUSTED"
            ? 429
            : primaryCode === "MODEL_NOT_FOUND"
              ? 404
              : 500;
        res.status(status).json(result);
        return;
      }

      res.status(200).json(result);
    } catch {
      res.status(500).json({
        ok: false,
        primary: {
          ok: false,
          model: getConfiguredGeminiModel(),
          secondaryModel: getConfiguredSecondaryGeminiModel(),
          latencyMs: 0,
          errorCode: "INTERNAL_ERROR",
          errorMessage: "Unexpected server error while verifying Gemini connectivity.",
        },
        secondary: null,
      });
    }
  });

  app.get("/api/ai/status", async (req: Request, res: Response) => {
    try {
      const snapshot = {
        ...getAiProvidersStatusSnapshot(),
        lastExecution: getLastAiExecutionSnapshot(),
      };
      const shouldProbe = req.query.probe === "true" || req.query.probe === "1";
      let liveCheck: Awaited<ReturnType<typeof verifyAllConfiguredGeminiModels>> | undefined;
      if (shouldProbe) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          liveCheck = await Promise.race([
            verifyAllConfiguredGeminiModels(),
            new Promise<never>((_resolve, reject) => {
              timer = setTimeout(
                () => reject(new DiscoverUpstreamError(504, "TIMEOUT", "AI provider probe timed out.")),
                10_000
              );
            }),
          ]);
        } finally {
          if (timer) clearTimeout(timer);
        }
      }

      res.status(200).json({
        ok: shouldProbe
          ? Boolean(liveCheck?.ok) || snapshot.groqConfigured || snapshot.openrouterConfigured
          : snapshot.configuredProvidersCount > 0,
        snapshot,
        ...(liveCheck ? { liveCheck } : {}),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendApiError(res, "/api/ai/status", err, "Unable to inspect AI provider status.");
    }
  });

  app.get("/api/catalog", (_req: Request, res: Response) => {
    const validation = validateLearningCatalog();
    res.status(200).json({
      entries: CURATED_LEARNING_CATALOG,
      validation,
    });
  });

  app.get("/api/opportunities", (req: Request, res: Response) => {
    const rawStatus = typeof req.query.status === "string" ? req.query.status.trim() : "all";
    const rawCategory = typeof req.query.category === "string" ? req.query.category.trim() : "all";
    const rawSector = typeof req.query.sector === "string" ? req.query.sector.trim() : "all";

    const statusFilter: "all" | OpportunityVerificationStatus =
      rawStatus === "verified" || rawStatus === "unverified" || rawStatus === "sample"
        ? rawStatus
        : "all";
    const categoryFilter: "all" | OpportunityCategory =
      rawCategory === "hackathon" ||
      rawCategory === "internship" ||
      rawCategory === "competition" ||
      rawCategory === "scholarship" ||
      rawCategory === "workshop"
        ? rawCategory
        : "all";

    const validation = validateOpportunitiesCatalog(OPPORTUNITIES_CATALOG);
    const filtered = filterOpportunities(OPPORTUNITIES_CATALOG, {
      statusFilter,
      categoryFilter,
      sectorFilter: rawSector,
    });

    res.status(200).json({
      ok: validation.valid,
      policy:
        "Verified opportunities require confirmed official direct URLs, organizer, eligibility evidence, and last-verified date. Unconfirmed fields display 'Not confirmed'. Illustrative samples carry zero external links or invented details.",
      validation,
      opportunities: filtered.all,
      grouped: {
        verified: filtered.verified,
        unverified: filtered.unverified,
        samples: filtered.samples,
      },
      counts: {
        total: filtered.all.length,
        verified: filtered.verified.length,
        unverified: filtered.unverified.length,
        sample: filtered.samples.length,
      },
    });
  });

  app.post("/api/discover/recommend", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const validatedProfile = validateRecommendProfileInput(req.body);
      const result = await generateCareerRecommendations(validatedProfile, { signal });
      if (!signal.aborted && !res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      sendApiError(res, "/api/discover/recommend", err, "Unexpected server error while generating recommendations.");
    } finally {
      cleanup();
    }
  });

  app.post("/api/discover/compare", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const { profile, careerIds } = validateCompareRequest(req.body);
      const result = await generateCareerComparison(profile, careerIds, { signal });
      if (!signal.aborted && !res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      sendApiError(res, "/api/discover/compare", err, "Unexpected server error while comparing career paths.");
    } finally {
      cleanup();
    }
  });

  app.post("/api/discover/skill-gaps", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const { profile, careerId } = validateSkillGapRequest(req.body);
      const result = await generateSkillGapReport(profile, careerId, { signal });
      if (!signal.aborted && !res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      sendApiError(res, "/api/discover/skill-gaps", err, "Unexpected server error while running skill-gap diagnostics.");
    } finally {
      cleanup();
    }
  });

  app.post("/api/roadmap/generate", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const { profile, careerId } = validateRoadmapRequest(req.body);
      const result = await generateCareerRoadmap(profile, careerId, { signal });
      if (!signal.aborted && !res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      sendApiError(res, "/api/roadmap/generate", err, "Unexpected server error while generating career roadmap.");
    } finally {
      cleanup();
    }
  });

  app.post("/api/learn/plan", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const { profile, careerId, focusSkillIds } = validateLearningPlanRequest(req.body);
      const result = await generateLearningPlan(profile, careerId, focusSkillIds, { signal });
      if (!signal.aborted && !res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      sendApiError(res, "/api/learn/plan", err, "Unexpected server error while generating learning plan.");
    } finally {
      cleanup();
    }
  });

  app.post("/api/agent/respond", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const { profile, message, history } = validateAgentRequest(req.body);
      const result = await generateCareerAgentReply(profile, message, history, { signal });
      if (!signal.aborted && !res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      sendApiError(res, "/api/agent/respond", err, "Unexpected server error while querying AI Career Agent.");
    } finally {
      cleanup();
    }
  });

  app.post("/api/assessment/run", async (req: Request, res: Response) => {
    const { signal, cleanup } = createRequestAbortSignal(res);
    try {
      const validatedProfile = validateRecommendProfileInput(req.body);
      const allowFallback = isPlainObject(req.body) && req.body.allowFallback === true;
      const runResult = await executeMultiAgentAssessment(validatedProfile, { signal });

      if (signal.aborted || res.headersSent) {
        return;
      }

      if (
        !allowFallback &&
        runResult.consolidatedReport?.aiSummary?.completionStatus === "all-providers-failed"
      ) {
        res.status(503).json({
          errorCode: "ALL_AI_PROVIDERS_UNAVAILABLE",
          error:
            "All configured AI providers (Gemini, Groq, OpenRouter) failed or are currently unavailable. Please retry in a moment.",
          retryable: true,
          aiSummary: runResult.consolidatedReport.aiSummary,
        });
        return;
      }

      res.status(200).json(runResult);
    } catch (err) {
      sendApiError(res, "/api/assessment/run", err, "Unexpected server error while executing multi-agent assessment.");
    } finally {
      cleanup();
    }
  });

  // Catch-all for any unmatched /api or /api/* route before Vite or static SPA fallback.
  app.use("/api", (req: Request, res: Response) => {
    res.status(404).json({
      errorCode: "API_NOT_FOUND",
      error: `API route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // Ensure API errors (such as malformed JSON body or payload limits from express.json)
  // always return structured JSON rather than Express's default HTML error page.
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const errObj = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const isJsonSyntaxError =
      err instanceof SyntaxError &&
      (errObj.type === "entity.parse.failed" || errObj.status === 400);
    const isPayloadTooLarge =
      errObj.type === "entity.too.large" || errObj.status === 413 || errObj.statusCode === 413;

    if (req.path === "/api" || req.path.startsWith("/api/") || isJsonSyntaxError || isPayloadTooLarge) {
      if (isJsonSyntaxError) {
        res.status(400).json({
          errorCode: "INVALID_JSON",
          error: "Request body contains invalid JSON.",
        });
        return;
      }
      if (isPayloadTooLarge) {
        res.status(413).json({
          errorCode: "PAYLOAD_TOO_LARGE",
          error: "Request payload exceeds the 1MB limit.",
        });
        return;
      }

      const status =
        typeof errObj.status === "number" && errObj.status >= 400 && errObj.status < 500
          ? errObj.status
          : 500;
      res.status(status).json({
        errorCode: "INTERNAL_ERROR",
        error: "Unexpected server error.",
      });
      return;
    }

    next(err);
  });

  if (isDevMode) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path === "/api" || req.path.startsWith("/api/")) {
        res.status(404).json({
          errorCode: "API_NOT_FOUND",
          error: "API route not found.",
        });
        return;
      }
      vite.middlewares(req, res, next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    const indexHtmlPath = path.join(distDir, "index.html");

    if (!fs.existsSync(indexHtmlPath)) {
      console.error("Production build missing: run `npm run build` before `npm start`.");
    }

    app.use(express.static(distDir));
    app.get("*", (req: Request, res: Response) => {
      if (req.path === "/api" || req.path.startsWith("/api/")) {
        res.status(404).json({
          errorCode: "API_NOT_FOUND",
          error: "API route not found.",
        });
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(`CareerOS server listening on http://${HOST}:${PORT} (${isDevMode ? "dev" : "prod"})`);
  });
  httpServer.requestTimeout = 130_000;
}

createServer().catch((err) => {
  console.error("Failed to start CareerOS server:", err instanceof Error ? err.message : "Unknown error");
  process.exit(1);
});
