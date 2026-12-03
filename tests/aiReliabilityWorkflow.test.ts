import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AiInFlightRegistry,
  AiRequestError,
  executeAiFetchJson,
  formatAiActionError,
  isAiRequestCancelledError,
  isAiRequestTimeoutError,
} from "../src/domain/aiRequestClient.ts";
import { createDefaultStudentProfile, type StudentProfile } from "../src/domain/types.ts";
import type { GeminiClientLike } from "../server/aiProvider.ts";
import {
  generateCareerAgentReply,
  generateCareerComparison,
  generateCareerRecommendations,
  generateCareerRoadmap,
  generateLearningPlan,
  generateSkillGapReport,
  type ProviderTestOverrides,
} from "../server/discoverService.ts";
import { executeMultiAgentAssessment } from "../server/multiAgent/orchestrator.ts";

function buildStudentProfile(): StudentProfile {
  const base = createDefaultStudentProfile({ id: "reliability-student-1" });
  return {
    ...base,
    identity: {
      fullName: "Riya Nair",
      degreeProgram: "BTech",
      branch: "Computer Science",
      academicYear: "2nd-year",
      weeklyHoursAvailable: 10,
    },
    discoveryTraits: {
      favoriteSubjects: ["Programming Fundamentals", "Algorithms"],
      naturalActivities: ["Building web apps", "Solving algorithmic problems"],
      workStylePreference: "hybrid-builder",
      problemFocus: ["Web & Mobile Applications", "AI & Smart Systems"],
      collaborationStyle: "small-team",
      twelveMonthGoal: "Complete a full-stack internship project.",
    },
    careerState: {
      targetCareerId: "fullstack-engineering",
      shortlistedCareerIds: ["fullstack-engineering", "ai-ml-engineering"],
      exploredCareerIds: ["fullstack-engineering"],
    },
    moduleProgress: {
      ...base.moduleProgress,
      discoverCompleted: true,
      onboardingStep: 4,
    },
  };
}

describe("1. Client Request Timeout, AbortController & Error Recovery", () => {
  it("aborts hanging requests on timeout and throws typed AiRequestError", async () => {
    let observedAbortSignal = false;
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          observedAbortSignal = true;
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });

    await assert.rejects(
      () =>
        executeAiFetchJson("/api/discover/recommend", {
          method: "POST",
          body: { profile: buildStudentProfile() },
          timeoutMs: 120,
          fallbackError: "Could not refresh career recommendations",
          fetchFn: hangingFetch,
        }),
      (err: unknown) => {
        assert.ok(err instanceof AiRequestError);
        assert.equal(isAiRequestTimeoutError(err), true);
        assert.equal(isAiRequestCancelledError(err), false);
        assert.equal(err.code, "REQUEST_TIMEOUT");
        assert.equal(err.statusCode, 504);
        assert.match(formatAiActionError(err, "fallback"), /timed out/i);
        return true;
      }
    );

    assert.equal(observedAbortSignal, true);
  });

  it("supports immediate manual cancellation via external AbortSignal without getting stuck", async () => {
    const controller = new AbortController();
    let abortedByFetch = false;

    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          abortedByFetch = true;
          const abortErr = new Error("Cancelled");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      });

    const promise = executeAiFetchJson("/api/learn/plan", {
      method: "POST",
      body: { profile: buildStudentProfile(), careerId: "fullstack-engineering" },
      timeoutMs: 15_000,
      signal: controller.signal,
      fallbackError: "Could not build learning plan",
      fetchFn: hangingFetch,
    });

    setTimeout(() => controller.abort(), 30);

    await assert.rejects(
      () => promise,
      (err: unknown) => {
        assert.ok(err instanceof AiRequestError);
        assert.equal(isAiRequestCancelledError(err), true);
        assert.equal(isAiRequestTimeoutError(err), false);
        assert.equal(err.code, "REQUEST_CANCELLED");
        return true;
      }
    );

    assert.equal(abortedByFetch, true);
  });

  it("rejects empty responses, HTML proxy responses, invalid JSON, HTTP errors, and malformed payloads", async () => {
    const mockJsonResponse = (status: number, body: string, contentType = "application/json") =>
      new Response(body, {
        status,
        headers: { "Content-Type": contentType },
      });

    await assert.rejects(
      () =>
        executeAiFetchJson("/api/discover/recommend", {
          timeoutMs: 2000,
          fallbackError: "Failed",
          fetchFn: async () => mockJsonResponse(502, ""),
        }),
      (err: unknown) => err instanceof AiRequestError && err.code === "EMPTY_RESPONSE"
    );

    await assert.rejects(
      () =>
        executeAiFetchJson("/api/learn/plan", {
          timeoutMs: 2000,
          fallbackError: "Failed",
          fetchFn: async () =>
            mockJsonResponse(502, "<html><body>502 Bad Gateway</body></html>", "text/html"),
        }),
      (err: unknown) => err instanceof AiRequestError && err.code === "HTML_RESPONSE"
    );

    await assert.rejects(
      () =>
        executeAiFetchJson("/api/roadmap/generate", {
          timeoutMs: 2000,
          fallbackError: "Failed",
          fetchFn: async () => mockJsonResponse(200, "{broken json"),
        }),
      (err: unknown) => err instanceof AiRequestError && err.code === "INVALID_JSON"
    );

    await assert.rejects(
      () =>
        executeAiFetchJson("/api/discover/recommend", {
          timeoutMs: 2000,
          fallbackError: "Failed",
          fetchFn: async () =>
            mockJsonResponse(
              503,
              JSON.stringify({
                error: "AI service unavailable",
                details: ["Please retry shortly."],
                errorCode: "ALL_PROVIDERS_DOWN",
              })
            ),
        }),
      (err: unknown) =>
        err instanceof AiRequestError &&
        err.statusCode === 503 &&
        err.code === "ALL_PROVIDERS_DOWN" &&
        err.message.includes("Please retry shortly.")
    );

    await assert.rejects(
      () =>
        executeAiFetchJson("/api/discover/recommend", {
          timeoutMs: 2000,
          fallbackError: "Failed",
          fetchFn: async () => mockJsonResponse(200, JSON.stringify({ recommendations: [] })),
          validatePayload: (payload) => {
            const p = payload as { recommendations?: unknown[] };
            if (!Array.isArray(p.recommendations) || p.recommendations.length === 0) {
              return "Recommendations list was empty.";
            }
            return null;
          },
        }),
      (err: unknown) =>
        err instanceof AiRequestError &&
        err.code === "MALFORMED_PAYLOAD" &&
        err.message === "Recommendations list was empty."
    );
  });
});

describe("2. In-Flight Registry Duplicate Prevention & Stale Race Protection", () => {
  it("prevents duplicate concurrent submissions and recovers cleanly after cancel or finish", () => {
    const registry = new AiInFlightRegistry();

    const first = registry.begin("recommend");
    assert.equal(first.started, true);
    if (!first.started) throw new Error("Expected first recommend call to start");

    assert.equal(registry.isInFlight("recommend"), true);
    const duplicate = registry.begin("recommend");
    assert.equal(duplicate.started, false);

    // Other modules remain independent
    const learnStart = registry.begin("learn-plan");
    assert.equal(learnStart.started, true);

    // Cancelling recommend aborts controller and unlocks immediate restart
    assert.equal(registry.cancel("recommend"), true);
    assert.equal(first.controller.signal.aborted, true);
    assert.equal(registry.isInFlight("recommend"), false);

    const restarted = registry.begin("recommend");
    assert.equal(restarted.started, true);
    if (!restarted.started) throw new Error("Expected restarted recommend call to start");

    // Stale finally-block cleanup from cancelled request MUST NOT clobber newer active request
    assert.equal(registry.isCurrent("recommend", first.requestId), false);
    assert.equal(registry.finish("recommend", first.requestId), false);
    assert.equal(registry.isInFlight("recommend"), true);

    // Finishing current request unlocks properly
    assert.equal(registry.finish("recommend", restarted.requestId), true);
    assert.equal(registry.isInFlight("recommend"), false);

    registry.cancelAll();
    assert.equal(registry.isInFlight("learn-plan"), false);
  });
});

describe("3. Backend Bounded Total Budgets & Non-AI Fallback Guarantees", () => {
  it("bounds total wait time across stalled Gemini + Groq + OpenRouter providers and returns non-AI fallback", async () => {
    const profile = buildStudentProfile();
    const hangingGemini: GeminiClientLike = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };
    const hangingOpenAi = {
      chatCompletion: () => new Promise<string>(() => {}),
    };

    const overrides: ProviderTestOverrides = {
      client: hangingGemini,
      openAiClient: hangingOpenAi,
      apiKeyAvailable: true,
      groqApiKeyAvailable: true,
      openrouterApiKeyAvailable: true,
      primaryModel: "gemini-primary-slow",
      secondaryModel: "gemini-secondary-slow",
      maxAttemptsPerModel: 2,
      timeoutMs: 120,
      totalBudgetMs: 260,
      baseBackoffMs: 10,
      maxBackoffMs: 20,
    };

    const startedAt = Date.now();
    const [rec, plan, gap, roadmap, cmp, agent] = await Promise.all([
      generateCareerRecommendations(profile, overrides),
      generateLearningPlan(profile, "fullstack-engineering", ["web-basics"], overrides),
      generateSkillGapReport(profile, "fullstack-engineering", overrides),
      generateCareerRoadmap(profile, "fullstack-engineering", overrides),
      generateCareerComparison(profile, ["fullstack-engineering", "ai-ml-engineering"], overrides),
      generateCareerAgentReply(profile, "What project should I start?", [], overrides),
    ]);
    const elapsed = Date.now() - startedAt;

    assert.ok(elapsed < 2500, `Expected bounded completion <2500ms, got ${elapsed}ms`);

    for (const meta of [
      rec.aiMeta,
      plan.aiMeta,
      gap.aiMeta,
      roadmap.aiMeta,
      cmp.aiMeta,
      agent.aiMeta,
    ]) {
      assert.equal(meta.source, "rule-based-fallback");
      assert.equal(meta.isAiGenerated, false);
      assert.equal(meta.fallbackUsed, true);
      assert.match(meta.fallbackReason ?? "", /Not AI-generated/i);
    }
  });

  it("aborts immediately when request AbortSignal fires rather than waiting for full provider cascade", async () => {
    const profile = buildStudentProfile();
    const controller = new AbortController();

    const hangingGemini: GeminiClientLike = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };

    setTimeout(() => controller.abort(new Error("Client disconnected")), 40);

    await assert.rejects(
      () =>
        generateLearningPlan(profile, "fullstack-engineering", [], {
          client: hangingGemini,
          apiKeyAvailable: true,
          groqApiKeyAvailable: false,
          openrouterApiKeyAvailable: false,
          timeoutMs: 10_000,
          totalBudgetMs: 10_000,
          signal: controller.signal,
        }),
      (err: unknown) => err instanceof Error && err.name === "AbortError"
    );
  });
});

describe("4. Multi-Agent Assessment Bounded Orchestration & Abort Handling", () => {
  it("completes cleanly within bounded budget and honestly marks fallback outputs as Not AI-generated", async () => {
    const profile = buildStudentProfile();
    const slowGemini: GeminiClientLike = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };

    const startedAt = Date.now();
    const run = await executeMultiAgentAssessment(profile, {
      totalBudgetMs: 900,
      overrides: {
        client: slowGemini,
        apiKeyAvailable: true,
        groqApiKeyAvailable: false,
        openrouterApiKeyAvailable: false,
        maxAttemptsPerModel: 1,
        timeoutMs: 100,
        totalBudgetMs: 120,
      },
    });
    const elapsed = Date.now() - startedAt;

    assert.ok(elapsed < 3000, `Expected bounded 7-agent fallback <3000ms, got ${elapsed}ms`);
    assert.equal(run.status, "completed");
    assert.equal(run.aiSummary?.completionStatus, "all-providers-failed");
    assert.equal(run.aiSummary?.aiGeneratedCount, 0);
    assert.equal(run.aiSummary?.fallbackCount, 7);
    assert.ok(
      run.consolidatedReport?.warnings.every((w) => w.includes("Not AI-generated")),
      "All fallback warnings must preserve Not AI-generated disclosure"
    );
  });

  it("aborts multi-agent assessment cleanly if caller signal aborts mid-run", async () => {
    const profile = buildStudentProfile();
    const controller = new AbortController();

    const slowGemini: GeminiClientLike = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };

    setTimeout(() => controller.abort(new Error("User cancelled assessment")), 50);

    await assert.rejects(
      () =>
        executeMultiAgentAssessment(profile, {
          signal: controller.signal,
          totalBudgetMs: 30_000,
          overrides: {
            client: slowGemini,
            apiKeyAvailable: true,
            groqApiKeyAvailable: false,
            openrouterApiKeyAvailable: false,
            timeoutMs: 10_000,
          },
        }),
      (err: unknown) => err instanceof Error && err.name === "AbortError"
    );
  });
});
