import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CAREER_CATALOG } from "../src/data/careerCatalog.ts";
import { CURATED_LEARNING_CATALOG } from "../src/data/learningCatalog.ts";
import {
  isValidHttpsUrl,
  resolveCatalogResourcesByIds,
  validateLearningCatalog,
} from "../src/domain/catalogValidation.ts";
import {
  computeNextShortlist,
  filterCareerCatalog,
  resolveDefaultSkillGapCareerId,
} from "../src/domain/discoverSelectors.ts";
import {
  applyProfileEditsPreservingCareerState,
  validateOnboardingStep,
} from "../src/domain/onboardingValidation.ts";
import { createDefaultStudentProfile, type StudentProfile } from "../src/domain/types.ts";
import { LocalStorageProfileRepository } from "../src/repositories/LocalStorageProfileRepository.ts";
import type { StorageLike } from "../src/repositories/ProfileRepository.ts";
import {
  classifyGeminiError,
  executeStructuredGeminiWithFallback,
  type GeminiClientLike,
} from "../server/aiProvider.ts";
import {
  DiscoverUpstreamError,
  parseAndValidateCareerAgentResponse,
  parseAndValidateComparisonResponse,
  parseAndValidateLearningPlanResponse,
  parseAndValidateRecommendationsResponse,
  parseAndValidateRoadmapResponse,
  parseAndValidateSkillGapResponse,
} from "../server/aiSchemas.ts";
import {
  generateCareerAgentReply,
  generateCareerComparison,
  generateCareerRecommendations,
  generateCareerRoadmap,
  generateLearningPlan,
  generateSkillGapReport,
} from "../server/discoverService.ts";
import { redactSensitiveText } from "../server/geminiClient.ts";

function buildValidTestProfile(): StudentProfile {
  const base = createDefaultStudentProfile({ id: "test-student-1" });
  return {
    ...base,
    identity: {
      fullName: "Aarav Sharma",
      degreeProgram: "BTech",
      branch: "Computer Science",
      academicYear: "1st-year",
      weeklyHoursAvailable: 12,
    },
    discoveryTraits: {
      favoriteSubjects: ["Programming Fundamentals", "Probability & Statistics"],
      naturalActivities: ["Building small apps or websites", "Automating repetitive tasks"],
      workStylePreference: "hybrid-builder",
      problemFocus: ["Web & Mobile Applications", "AI & Smart Systems"],
      collaborationStyle: "small-team",
      twelveMonthGoal: "Ship 2 full-stack projects and apply for summer internships.",
    },
    careerState: {
      targetCareerId: "fullstack-engineering",
      shortlistedCareerIds: ["fullstack-engineering", "ai-ml-engineering"],
      exploredCareerIds: ["fullstack-engineering", "ai-ml-engineering"],
    },
    moduleProgress: {
      ...base.moduleProgress,
      discoverCompleted: true,
      onboardingStep: 4,
    },
  };
}

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
}

describe("1. Structured Gemini JSON Schema Validation (all 6 AI features)", () => {
  const now = "2026-12-02T10:00:00.000Z";

  it("validates structured career recommendations payload", () => {
    const raw = JSON.stringify({
      methodologyNote:
        "Scores reflect exploratory self-reported alignment across subjects, problem focus, and weekly time.",
      recommendations: [
        {
          careerId: "fullstack-engineering",
          matchScore: 91,
          scoreLimitationNote: "Exploratory signal only; does not measure coding proficiency.",
          fitSummary: "Strong match for building web apps end to end.",
          whyItFits: ["Enjoys building apps", "Hybrid builder work style"],
          watchOuts: ["Rapidly shifting frontend tooling"],
          firstYearFocus: "Master TypeScript, React, and REST APIs.",
        },
        {
          careerId: "backend-distributed-systems",
          matchScore: 84,
          scoreLimitationNote: "Exploratory fit based on problem interests.",
          fitSummary: "Fits automation and backend logic interests.",
          whyItFits: ["Likes automating workflows"],
          watchOuts: ["Less visual feedback early on"],
          firstYearFocus: "Learn relational databases and API design.",
        },
        {
          careerId: "ai-ml-engineering",
          matchScore: 79,
          scoreLimitationNote: "Requires deeper math investment over time.",
          fitSummary: "Aligns with probability and AI interest.",
          whyItFits: ["Likes probability and statistics"],
          watchOuts: ["Steeper math curve"],
          firstYearFocus: "Build Python and linear algebra foundations.",
        },
        {
          careerId: "product-management",
          matchScore: 75,
          scoreLimitationNote: "Exploratory fit indicator.",
          fitSummary: "Combines technical fluency with product strategy.",
          whyItFits: ["Enjoys user-facing impact"],
          watchOuts: ["Requires strong prioritization skills"],
          firstYearFocus: "Ship interactive prototypes and gather user feedback.",
        },
      ],
    });

    const parsed = parseAndValidateRecommendationsResponse(raw, now);
    assert.equal(parsed.recommendations.length, 4);
    assert.equal(parsed.recommendations[0].careerId, "fullstack-engineering");
    assert.equal(parsed.recommendations[0].matchScore, 91);
  });

  it("validates structured career comparison payload and resolves catalog resources", () => {
    const raw = JSON.stringify({
      bestStartingFitCareerId: "fullstack-engineering",
      comparisonSummary: "Full-Stack Engineering offers a faster 1st-year feedback loop.",
      tradeOffHighlights: ["Lower math prerequisite than AI/ML", "Broad internship market"],
      careerBreakdowns: [
        {
          careerId: "fullstack-engineering",
          fitHeadline: "Fast visual feedback and strong portfolio velocity",
          keyAdvantage: "Easy to demo web projects to peers and recruiters.",
          keyChallenge: "Many frameworks to navigate.",
          recommendedFirstExperiment: "Build a student club directory.",
        },
        {
          careerId: "ai-ml-engineering",
          fitHeadline: "Math-heavy modeling and applied intelligence",
          keyAdvantage: "Directly leverages probability and stats.",
          keyChallenge: "Steeper prerequisite ramp.",
          recommendedFirstExperiment: "Build a course review classifier.",
        },
      ],
      decisionNextStep: "Complete a 2-week web prototype first.",
      resourceIds: ["mdn-web-docs", "kaggle-learn"],
    });

    const parsed = parseAndValidateComparisonResponse(
      raw,
      ["fullstack-engineering", "ai-ml-engineering"],
      now
    );
    assert.equal(parsed.bestStartingFitCareerId, "fullstack-engineering");
    assert.equal(parsed.careerBreakdowns.length, 2);
    assert.deepEqual(parsed.resourceIds, ["mdn-web-docs", "kaggle-learn"]);
    assert.equal(parsed.noVerifiedMatch, false);
  });

  it("validates structured skill-gap, roadmap, learning plan, and AI agent responses", () => {
    const gapRaw = JSON.stringify({
      readinessSummary: "Solid beginner start for Full-Stack Engineering.",
      items: [
        {
          skillId: "prog-fundamentals",
          skillName: "Programming Fundamentals",
          category: "programming",
          status: "priority-next",
          currentLevel: "beginner",
          targetLevel: "Comfortable problem solving",
          rationale: "Core prerequisite.",
          firstStepIdea: "Build 3 small TypeScript CLI drills.",
        },
        {
          skillId: "web-basics",
          skillName: "Web & HTTP Basics",
          category: "programming",
          status: "priority-next",
          currentLevel: "none",
          targetLevel: "Build REST + React UI",
          rationale: "Essential for web tracks.",
          firstStepIdea: "Follow MDN HTML/CSS guide.",
        },
        {
          skillId: "git-github",
          skillName: "Git & GitHub",
          category: "tools-collab",
          status: "foundation-met",
          currentLevel: "intermediate",
          targetLevel: "Branch & PR workflow",
          rationale: "Team workflow staple.",
          firstStepIdea: "Open a PR on a club repository.",
        },
      ],
      explorationAreas: ["Frontend Web Developer", "Full-Stack Intern"],
      recommendedResourceIds: ["mdn-web-docs", "pro-git-book"],
    });
    const gap = parseAndValidateSkillGapResponse(gapRaw, "fullstack-engineering", now);
    assert.equal(gap.items.length, 3);
    assert.deepEqual(gap.recommendedResourceIds, ["mdn-web-docs", "pro-git-book"]);

    const roadmapRaw = JSON.stringify({
      horizonLabel: "6-Month 1st-Year Roadmap",
      overview: "Three progressive phases paced at 12 hrs/week.",
      phases: [
        {
          phaseNumber: 1,
          title: "Phase 1: Web Foundations",
          durationLabel: "Weeks 1–4",
          focusSkills: ["HTML/CSS", "TypeScript"],
          milestones: ["Build responsive landing page"],
          deliverable: "Personal portfolio starter",
          resourceIds: ["mdn-web-docs"],
        },
        {
          phaseNumber: 2,
          title: "Phase 2: Full-Stack App",
          durationLabel: "Weeks 5–10",
          focusSkills: ["React", "Express API"],
          milestones: ["Deploy Express + PostgreSQL mini-app"],
          deliverable: "Deployed study tracker",
          resourceIds: ["react-official-learn"],
        },
      ],
      opportunityIds: ["mlh-hackathons"],
    });
    const roadmap = parseAndValidateRoadmapResponse(roadmapRaw, "fullstack-engineering", now);
    assert.equal(roadmap.phases.length, 2);
    assert.deepEqual(roadmap.opportunityIds, ["mlh-hackathons"]);

    const planRaw = JSON.stringify({
      planSummary: "Targeted 2-module sprint for core web skills.",
      modules: [
        {
          moduleNumber: 1,
          title: "Module 1: Web Standards",
          targetSkill: "Web & HTTP Basics",
          estimatedHours: 8,
          activities: ["Study DOM & fetch API"],
          checkpoint: "Ship a fetch-powered weather widget.",
          resourceIds: ["mdn-web-docs"],
        },
        {
          moduleNumber: 2,
          title: "Module 2: React UI State",
          targetSkill: "React",
          estimatedHours: 10,
          activities: ["Build state-driven form"],
          checkpoint: "Deploy interactive todo tracker.",
          resourceIds: ["react-official-learn"],
        },
      ],
    });
    const plan = parseAndValidateLearningPlanResponse(planRaw, "fullstack-engineering", 12, now);
    assert.equal(plan.modules.length, 2);
    assert.equal(plan.weeklyHoursBudget, 12);

    const agentRaw = JSON.stringify({
      replySummary: "Focus on one full-stack project first.",
      directAnswer: "Prioritize shipping one end-to-end web app before diving into advanced ML.",
      actionSteps: ["Finish React docs tutorial", "Join an upcoming MLH hackathon"],
      referencedCareerIds: ["fullstack-engineering"],
      resourceIds: ["react-official-learn"],
      opportunityIds: ["mlh-hackathons"],
      groundingNote: "Grounded in your profile and curated catalog.",
    });
    const agent = parseAndValidateCareerAgentResponse(agentRaw, now);
    assert.deepEqual(agent.referencedCareerIds, ["fullstack-engineering"]);
    assert.deepEqual(agent.resourceIds, ["react-official-learn"]);
    assert.deepEqual(agent.opportunityIds, ["mlh-hackathons"]);
  });
});

describe("2. Rejection of Malformed, Incomplete, and Invalid AI Responses", () => {
  const now = "2026-12-02T10:00:00.000Z";

  it("rejects non-JSON, non-object JSON, missing required fields, and invalid counts", () => {
    assert.throws(
      () => parseAndValidateRecommendationsResponse("{not valid json", now),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.code === "MALFORMED_AI_RESPONSE"
    );

    assert.throws(
      () => parseAndValidateRecommendationsResponse("[1, 2, 3]", now),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.code === "MALFORMED_AI_RESPONSE"
    );

    // Fewer than 4 valid canonical tracks should be rejected
    assert.throws(
      () =>
        parseAndValidateRecommendationsResponse(
          JSON.stringify({
            methodologyNote: "Valid note explaining limitations of scores.",
            recommendations: [
              {
                careerId: "nonexistent-career",
                matchScore: 95,
                scoreLimitationNote: "Note",
                fitSummary: "Summary",
                whyItFits: ["Reason"],
                watchOuts: ["Watch out"],
                firstYearFocus: "Focus",
              },
            ],
          }),
          now
        ),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.statusCode === 422
    );

    // Comparison missing breakdown for one of the requested careers
    assert.throws(
      () =>
        parseAndValidateComparisonResponse(
          JSON.stringify({
            bestStartingFitCareerId: "fullstack-engineering",
            comparisonSummary: "Summary",
            tradeOffHighlights: ["Tradeoff"],
            careerBreakdowns: [
              {
                careerId: "fullstack-engineering",
                fitHeadline: "Headline",
                keyAdvantage: "Adv",
                keyChallenge: "Chal",
                recommendedFirstExperiment: "Exp",
              },
            ],
            decisionNextStep: "Next",
            resourceIds: [],
          }),
          ["fullstack-engineering", "ai-ml-engineering"],
          now
        ),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.code === "MALFORMED_AI_RESPONSE"
    );

    // Roadmap with < 2 phases rejected
    assert.throws(
      () =>
        parseAndValidateRoadmapResponse(
          JSON.stringify({
            horizonLabel: "6 months",
            overview: "Overview",
            phases: [],
            opportunityIds: [],
          }),
          "fullstack-engineering",
          now
        ),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.code === "MALFORMED_AI_RESPONSE"
    );

    // Learning plan missing modules rejected
    assert.throws(
      () =>
        parseAndValidateLearningPlanResponse(
          JSON.stringify({ planSummary: "Only summary" }),
          "fullstack-engineering",
          10,
          now
        ),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.code === "MALFORMED_AI_RESPONSE"
    );

    // Agent missing actionSteps rejected
    assert.throws(
      () =>
        parseAndValidateCareerAgentResponse(
          JSON.stringify({
            replySummary: "Hi",
            directAnswer: "Answer",
            actionSteps: [],
            groundingNote: "Note",
          }),
          now
        ),
      (err: unknown) => err instanceof DiscoverUpstreamError && err.code === "MALFORMED_AI_RESPONSE"
    );
  });
});

describe("3 & 4. Curated Catalog Integrity, URL Rejection, Deduplication & No-Match Handling", () => {
  it("validates the production curated learning & opportunity catalog has zero issues", () => {
    const check = validateLearningCatalog(CURATED_LEARNING_CATALOG);
    assert.equal(check.valid, true, JSON.stringify(check.issues));
    assert.ok(check.totalEntries >= 25);
  });

  it("rejects non-HTTPS, localhost, malformed, and javascript URLs", () => {
    assert.equal(isValidHttpsUrl("https://react.dev/learn"), true);
    assert.equal(isValidHttpsUrl("http://react.dev/learn"), false);
    assert.equal(isValidHttpsUrl("javascript:alert(1)"), false);
    assert.equal(isValidHttpsUrl("https://localhost:3000/test"), false);
    assert.equal(isValidHttpsUrl("https://intranet.local/docs"), false);
    assert.equal(isValidHttpsUrl("not a url"), false);
  });

  it("strips unknown IDs, deduplicates duplicates while preserving order, and sets noVerifiedMatch when empty", () => {
    const resolved = resolveCatalogResourcesByIds([
      "mdn-web-docs",
      "https://evil-model-invented-url.com/phishing",
      "invented-id-999",
      "mdn-web-docs",
      "react-official-learn",
      "mlh-hackathons", // excluded when allowedKinds=["learning-resource"]
    ], {
      allowedKinds: ["learning-resource"],
    });

    assert.deepEqual(
      resolved.entries.map((e) => e.id),
      ["mdn-web-docs", "react-official-learn"]
    );
    assert.deepEqual(resolved.duplicateIdsRemoved, ["mdn-web-docs"]);
    assert.ok(resolved.rejectedIds.includes("invented-id-999"));
    assert.ok(resolved.rejectedIds.includes("mlh-hackathons"));
    assert.equal(resolved.noVerifiedMatch, false);

    const empty = resolveCatalogResourcesByIds(["invented-only", "https://fake.example.com"]);
    assert.equal(empty.entries.length, 0);
    assert.equal(empty.noVerifiedMatch, true);
    assert.ok(empty.notice && empty.notice.length > 0);
  });

  it("drops catalog entries with non-HTTPS URLs even if present in a custom catalog", () => {
    const unsafeEntry = {
      ...CURATED_LEARNING_CATALOG[0],
      id: "unsafe-http-entry",
      url: "http://insecure.example.com/guide",
    };
    const check = validateLearningCatalog([unsafeEntry]);
    assert.equal(check.valid, false);
    assert.ok(check.issues.some((i) => i.entryId === "unsafe-http-entry"));

    const resolved = resolveCatalogResourcesByIds(["unsafe-http-entry"], {
      catalog: [unsafeEntry],
    });
    assert.equal(resolved.entries.length, 0);
    assert.equal(resolved.noVerifiedMatch, true);
  });
});

describe("5, 6 & 7. Resilient Gemini Fallback Chain, Retries, Backoff & Deterministic Rule-Based Fallback", () => {
  const validAgentJson = JSON.stringify({
    replySummary: "AI Advisor Response",
    directAnswer: "Start with TypeScript and small React components.",
    actionSteps: ["Read React Learn docs", "Ship one CRUD app"],
    referencedCareerIds: ["fullstack-engineering"],
    resourceIds: ["react-official-learn"],
    opportunityIds: ["mlh-hackathons"],
    groundingNote: "Grounded in student profile.",
  });

  it("returns primary Gemini response when primary succeeds", async () => {
    const profile = buildValidTestProfile();
    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async () => ({ text: validAgentJson }),
      },
    };

    const result = await generateCareerAgentReply(profile, "What should I build first?", [], {
      client: mockClient,
      apiKeyAvailable: true,
      primaryModel: "gemini-4-hydrogen",
      secondaryModel: "gemini-secondary-test",
    });

    assert.equal(result.aiMeta.source, "gemini-primary");
    assert.equal(result.aiMeta.isAiGenerated, true);
    assert.equal(result.aiMeta.fallbackUsed, false);
    assert.equal(result.aiMeta.modelUsed, "gemini-4-hydrogen");
  });

  it("retries transient 429 honoring Retry-After and falls back to secondary model when primary exhausts", async () => {
    const sleepCalls: number[] = [];
    const modelsCalled: string[] = [];

    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async ({ model }) => {
          modelsCalled.push(model);
          if (model === "gemini-primary-test") {
            const err = new Error("429 RESOURCE_EXHAUSTED retry-after: 2");
            throw err;
          }
          return { text: validAgentJson };
        },
      },
    };

    const result = await executeStructuredGeminiWithFallback({
      featureName: "test-agent",
      prompt: "prompt",
      systemInstruction: "sys",
      responseSchema: {},
      validateAndParse: (raw) => parseAndValidateCareerAgentResponse(raw, "2026-12-02T10:00:00Z"),
      buildRuleBasedFallback: () => {
        throw new Error("Should not hit rule-based fallback");
      },
      primaryModel: "gemini-primary-test",
      secondaryModel: "gemini-secondary-test",
      client: mockClient,
      apiKeyAvailable: true,
      maxAttemptsPerModel: 2,
      baseBackoffMs: 200,
      maxBackoffMs: 5000,
      sleepFn: async (ms) => {
        sleepCalls.push(ms);
      },
      randomFn: () => 0,
      logger: () => {},
    });

    assert.deepEqual(modelsCalled, [
      "gemini-primary-test",
      "gemini-primary-test",
      "gemini-secondary-test",
    ]);
    assert.deepEqual(sleepCalls, [2000]);
    assert.equal(result.aiMeta.source, "gemini-secondary");
    assert.equal(result.aiMeta.isAiGenerated, true);
    assert.equal(result.aiMeta.fallbackUsed, true);
    assert.equal(result.aiMeta.modelUsed, "gemini-secondary-test");
  });

  it("fails fast without retrying permanent errors like API_KEY_INVALID and uses rule-based fallback", async () => {
    let callCount = 0;
    const sleepCalls: number[] = [];
    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          callCount += 1;
          throw new Error("400 API_KEY_INVALID: bad api key AIzaSySecretKeyShouldNotLeak123456");
        },
      },
    };

    const profile = buildValidTestProfile();
    const recResult = await generateCareerRecommendations(profile, {
      client: mockClient,
      apiKeyAvailable: true,
      primaryModel: "gemini-4-hydrogen",
      secondaryModel: "gemini-secondary-test",
      maxAttemptsPerModel: 3,
      sleepFn: async (ms) => {
        sleepCalls.push(ms);
      },
    });

    // Must fail fast on attempt 1 and skip secondary model for API_KEY_INVALID
    assert.equal(callCount, 1);
    assert.equal(sleepCalls.length, 0);
    assert.equal(recResult.aiMeta.source, "rule-based-fallback");
    assert.equal(recResult.aiMeta.isAiGenerated, false);
    assert.equal(recResult.aiMeta.fallbackUsed, true);
    assert.equal(recResult.aiMeta.modelUsed, null);
    assert.ok(recResult.recommendations.length >= 4);
  });

  it("executes deterministic rule-based fallback cleanly across all 6 AI endpoints when both models fail", async () => {
    const profile = buildValidTestProfile();
    const always503Client: GeminiClientLike = {
      models: {
        generateContent: async () => {
          throw new Error("503 UNAVAILABLE service busy");
        },
      },
    };
    const overrides = {
      client: always503Client,
      apiKeyAvailable: true,
      primaryModel: "gemini-primary-down",
      secondaryModel: "gemini-secondary-down",
      maxAttemptsPerModel: 2,
      baseBackoffMs: 10,
      maxBackoffMs: 20,
      sleepFn: async () => {},
    };

    const [rec, cmp, gap, roadmap, plan, agent] = await Promise.all([
      generateCareerRecommendations(profile, overrides),
      generateCareerComparison(profile, ["fullstack-engineering", "ai-ml-engineering"], overrides),
      generateSkillGapReport(profile, "fullstack-engineering", overrides),
      generateCareerRoadmap(profile, "fullstack-engineering", overrides),
      generateLearningPlan(profile, "fullstack-engineering", ["web-basics"], overrides),
      generateCareerAgentReply(profile, "How should I prepare for summer internships?", [], overrides),
    ]);

    for (const meta of [rec.aiMeta, cmp.aiMeta, gap.aiMeta, roadmap.aiMeta, plan.aiMeta, agent.aiMeta]) {
      assert.equal(meta.source, "rule-based-fallback");
      assert.equal(meta.isAiGenerated, false);
      assert.equal(meta.fallbackUsed, true);
      assert.equal(meta.modelUsed, null);
    }

    assert.ok(rec.recommendations.length >= 4);
    assert.equal(cmp.careerBreakdowns.length, 2);
    assert.ok(gap.report.items.length >= 3);
    assert.equal(roadmap.phases.length, 3);
    assert.ok(plan.modules.length >= 1);
    assert.ok(agent.directAnswer.length > 20);
  });

  it("skips retries on daily quota exhaustion (GenerateRequestsPerDay / long retryDelay) and falls back cleanly", async () => {
    let callCount = 0;
    const sleepCalls: number[] = [];
    const loggedMessages: string[] = [];

    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          callCount += 1;
          throw new Error(
            'ApiError: {"error":{"code":429,"message":"GenerateRequestsPerDayPerProjectPerModel-FreeTier exceeded","status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"61769s"}]}}'
          );
        },
      },
    };

    const result = await executeStructuredGeminiWithFallback({
      featureName: "discover-recommend",
      prompt: "prompt",
      systemInstruction: "sys",
      responseSchema: {},
      validateAndParse: (raw) =>
        parseAndValidateRecommendationsResponse(raw, "2026-12-02T10:00:00Z"),
      buildRuleBasedFallback: (reason) => ({
        methodologyNote: `Fallback active: ${reason}`,
        recommendations: CAREER_CATALOG.slice(0, 4).map((c, idx) => ({
          careerId: c.id,
          matchScore: 80 - idx,
          scoreLimitationNote: "Rule-based",
          fitSummary: c.tagline,
          whyItFits: [c.whyStudentsLikeIt],
          watchOuts: [c.honestTradeOff],
          firstYearFocus: c.firstYearProjects[0],
          generatedAt: "2026-12-02T10:00:00Z",
        })),
      }),
      primaryModel: "gemini-4-hydrogen",
      secondaryModel: null,
      client: mockClient,
      apiKeyAvailable: true,
      maxAttemptsPerModel: 2,
      sleepFn: async (ms) => {
        sleepCalls.push(ms);
      },
      logger: (_level, msg) => {
        loggedMessages.push(msg);
      },
    });

    assert.equal(callCount, 1);
    assert.equal(sleepCalls.length, 0);
    assert.equal(result.aiMeta.source, "rule-based-fallback");
    assert.equal(result.aiMeta.isAiGenerated, false);
    assert.equal(loggedMessages.some((m) => m.includes("ApiError")), false);
  });

  it("classifies transient vs permanent Gemini errors accurately", () => {
    assert.equal(classifyGeminiError(new Error("429 RESOURCE_EXHAUSTED")).retryable, true);
    assert.equal(
      classifyGeminiError(new Error("429 GenerateRequestsPerDayPerProjectPerModel-FreeTier retryDelay=61769s")).retryable,
      false
    );
    assert.equal(classifyGeminiError(new Error("503 UNAVAILABLE")).retryable, true);
    assert.equal(classifyGeminiError(new Error("404 NOT_FOUND")).code, "MODEL_NOT_FOUND");
    assert.equal(classifyGeminiError(new Error("403 PERMISSION_DENIED")).permanentAccountOrRequestError, true);
  });

  it("uses verified gemini-3.5-flash-lite as secondary model and ignores deprecated fallback env names", async () => {
    const { getConfiguredSecondaryGeminiModel, supportsThinkingLevel } = await import(
      "../server/geminiClient.ts"
    );
    const prevSecondary = process.env.GEMINI_SECONDARY_MODEL;
    const prevFallback = process.env.GEMINI_FALLBACK_MODEL;
    try {
      delete process.env.GEMINI_SECONDARY_MODEL;
      process.env.GEMINI_FALLBACK_MODEL = "gemini-2.5-flash";
      assert.equal(getConfiguredSecondaryGeminiModel(), "gemini-3.5-flash-lite");

      process.env.GEMINI_SECONDARY_MODEL = "none";
      assert.equal(getConfiguredSecondaryGeminiModel(), null);

      assert.equal(supportsThinkingLevel("gemini-4-hydrogen"), true);
      assert.equal(supportsThinkingLevel("gemini-3.5-flash-lite"), true);
      assert.equal(supportsThinkingLevel("gemini-2.5-flash"), false);
    } finally {
      if (prevSecondary === undefined) delete process.env.GEMINI_SECONDARY_MODEL;
      else process.env.GEMINI_SECONDARY_MODEL = prevSecondary;
      if (prevFallback === undefined) delete process.env.GEMINI_FALLBACK_MODEL;
      else process.env.GEMINI_FALLBACK_MODEL = prevFallback;
    }
  });
});

describe("8. Multi-Provider AI Architecture & Sensitive Token Redaction", () => {
  const now = "2026-12-02T10:00:00.000Z";

  it("redacts AIza keys, gsk_ Groq keys, or-v1 OpenRouter keys, Bearer tokens, and configured secrets", () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevGroq = process.env.GROQ_API_KEY;
    const prevOpen = process.env.OPENROUTER_API_KEY;
    process.env.GEMINI_API_KEY = "AIzaSyCustomGeminiKey123456789";
    process.env.GROQ_API_KEY = "gsk_groqsecretkeyabc123456789";
    process.env.OPENROUTER_API_KEY = "or-v1-openroutersecretkey9876543210abcdef";

    try {
      const leaky =
        "Failed with key AIzaSyCustomGeminiKey123456789, groq key gsk_groqsecretkeyabc123456789, openrouter or-v1-openroutersecretkey9876543210abcdef, and Bearer token_xyz";
      const sanitized = redactSensitiveText(leaky);

      assert.equal(sanitized.includes("AIzaSyCustomGeminiKey123456789"), false);
      assert.equal(sanitized.includes("gsk_groqsecretkeyabc123456789"), false);
      assert.equal(sanitized.includes("or-v1-openroutersecretkey9876543210abcdef"), false);
      assert.ok(sanitized.includes("[REDACTED"));
    } finally {
      if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGemini;
      if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = prevGroq;
      if (prevOpen === undefined) delete process.env.OPENROUTER_API_KEY;
      else process.env.OPENROUTER_API_KEY = prevOpen;
    }
  });

  it("falls back from Gemini to Groq successfully when Gemini fails", async () => {
    const profile = buildValidTestProfile();
    const failingGeminiClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          throw new Error("503 UNAVAILABLE gemini busy");
        },
      },
    };

    const validAgentJson = JSON.stringify({
      replySummary: "Groq AI Response",
      directAnswer: "Groq successfully handled the request.",
      actionSteps: ["Step 1 from Groq"],
      referencedCareerIds: ["fullstack-engineering"],
      resourceIds: ["mdn-web-docs"],
      opportunityIds: ["mlh-hackathons"],
      groundingNote: "Groq grounded response.",
    });

    const mockOpenAiClient = {
      chatCompletion: async () => validAgentJson,
    };

    const result = await generateCareerAgentReply(profile, "Hello Groq?", [], {
      client: failingGeminiClient,
      apiKeyAvailable: true,
      groqApiKeyAvailable: true,
      openrouterApiKeyAvailable: false,
      openAiClient: mockOpenAiClient,
    });

    assert.equal(result.aiMeta.source, "groq");
    assert.equal(result.aiMeta.isAiGenerated, true);
    assert.equal(result.aiMeta.fallbackUsed, true);
    assert.equal(result.aiMeta.modelUsed, "llama-3.3-70b-versatile");
  });

  it("falls back from Gemini and Groq to OpenRouter successfully", async () => {
    const profile = buildValidTestProfile();
    const failingGeminiClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          throw new Error("503 UNAVAILABLE");
        },
      },
    };

    const validAgentJson = JSON.stringify({
      replySummary: "OpenRouter AI Response",
      directAnswer: "OpenRouter successfully handled the request.",
      actionSteps: ["Step 1 from OpenRouter"],
      referencedCareerIds: ["fullstack-engineering"],
      resourceIds: ["mdn-web-docs"],
      opportunityIds: ["mlh-hackathons"],
      groundingNote: "OpenRouter grounded response.",
    });

    const mockOpenAiClient = {
      chatCompletion: async ({ url }: { url: string }) => {
        if (url.includes("groq.com")) {
          throw new Error("503 Groq busy");
        }
        return validAgentJson;
      },
    };

    const result = await generateCareerAgentReply(profile, "Hello OpenRouter?", [], {
      client: failingGeminiClient,
      apiKeyAvailable: true,
      groqApiKeyAvailable: true,
      openrouterApiKeyAvailable: true,
      openAiClient: mockOpenAiClient,
    });

    assert.equal(result.aiMeta.source, "openrouter");
    assert.equal(result.aiMeta.isAiGenerated, true);
    assert.equal(result.aiMeta.fallbackUsed, true);
    assert.equal(result.aiMeta.modelUsed, "meta-llama/llama-3.3-70b-instruct");
  });

  it("falls back to rule-based engine when Gemini, Groq, and OpenRouter all fail", async () => {
    const profile = buildValidTestProfile();
    const failingGeminiClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          throw new Error("503 UNAVAILABLE");
        },
      },
    };

    const mockOpenAiClient = {
      chatCompletion: async () => {
        throw new Error("503 Provider busy");
      },
    };

    const result = await generateCareerAgentReply(profile, "Fallback test?", [], {
      client: failingGeminiClient,
      apiKeyAvailable: true,
      groqApiKeyAvailable: true,
      openrouterApiKeyAvailable: true,
      openAiClient: mockOpenAiClient,
    });

    assert.equal(result.aiMeta.source, "rule-based-fallback");
    assert.equal(result.aiMeta.isAiGenerated, false);
    assert.equal(result.aiMeta.fallbackUsed, true);
  });
});

describe("9. Existing CareerOS Domain & Persistence Behavior Preserved", () => {
  it("persists, reloads, exports, imports, and preserves shortlist/explored state across edits", async () => {
    const repo = new LocalStorageProfileRepository({ storage: new MemoryStorage() });
    const profile = buildValidTestProfile();

    const saved = await repo.save(profile);
    const loaded = await repo.load();
    assert.ok(loaded);
    assert.equal(loaded.identity.fullName, "Aarav Sharma");
    assert.deepEqual(loaded.careerState.shortlistedCareerIds, [
      "fullstack-engineering",
      "ai-ml-engineering",
    ]);

    const updated = applyProfileEditsPreservingCareerState(
      saved,
      {
        identity: { ...saved.identity, weeklyHoursAvailable: 16 },
        discoveryTraits: saved.discoveryTraits,
        currentSkills: saved.currentSkills,
      },
      { completeDiscovery: true, onboardingStep: 4 }
    );
    await repo.save(updated);

    const exported = await repo.exportJson();
    await repo.reset();
    assert.equal(await repo.load(), null);

    const imported = await repo.importJson(exported);
    assert.equal(imported.identity.weeklyHoursAvailable, 16);
    assert.deepEqual(imported.careerState.shortlistedCareerIds, [
      "fullstack-engineering",
      "ai-ml-engineering",
    ]);
  });

  it("preserves onboarding validation, 12-track catalog filtering, shortlist cap, and skill-gap selector", () => {
    assert.equal(CAREER_CATALOG.length, 12);
    const step1Invalid = validateOnboardingStep(1, {
      ...buildValidTestProfile(),
      identity: {
        fullName: "A",
        degreeProgram: "",
        branch: "",
        academicYear: "1st-year",
        weeklyHoursAvailable: 0,
      },
    });
    assert.ok(step1Invalid.fullName);
    assert.ok(step1Invalid.weeklyHoursAvailable);

    const aiTracks = filterCareerCatalog("", "ai-data", "all");
    assert.ok(aiTracks.length >= 2);

    const capped = computeNextShortlist(
      ["fullstack-engineering", "ai-ml-engineering", "product-design"],
      "cybersecurity-appsec"
    );
    assert.equal(capped.action, "limit-reached");

    assert.equal(resolveDefaultSkillGapCareerId(buildValidTestProfile()), "fullstack-engineering");
  });

  it("retries malformed JSON and schema validation errors cleanly before falling back to Groq", async () => {
    const profile = buildValidTestProfile();
    let geminiCalls = 0;

    const malformedGeminiClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          geminiCalls += 1;
          if (geminiCalls === 1) {
            return { text: "{invalid json" };
          }
          // Schema validation failure: valid JSON object missing required fields
          return { text: JSON.stringify({ replySummary: "Missing fields" }) };
        },
      },
    };

    const fencedValidGroqJson = [
      "```json",
      JSON.stringify({
        replySummary: "Groq Recovered After Malformed Gemini",
        directAnswer: "Groq successfully parsed after Gemini returned malformed JSON and schema errors.",
        actionSteps: ["Build first project"],
        referencedCareerIds: ["fullstack-engineering"],
        resourceIds: ["mdn-web-docs"],
        opportunityIds: ["mlh-hackathons"],
        groundingNote: "Grounded in profile.",
      }),
      "```",
    ].join("\n");

    const result = await generateCareerAgentReply(profile, "Retry malformed test?", [], {
      client: malformedGeminiClient,
      apiKeyAvailable: true,
      groqApiKeyAvailable: true,
      openrouterApiKeyAvailable: false,
      primaryModel: "gemini-4-hydrogen",
      secondaryModel: null,
      maxAttemptsPerModel: 2,
      baseBackoffMs: 1,
      maxBackoffMs: 5,
      sleepFn: async () => {},
      openAiClient: {
        chatCompletion: async () => fencedValidGroqJson,
      },
    });

    assert.equal(geminiCalls, 2, "Must retry MALFORMED_AI_RESPONSE up to maxAttemptsPerModel");
    assert.equal(result.aiMeta.source, "groq");
    assert.equal(result.aiMeta.isAiGenerated, true);
    assert.equal(result.aiMeta.attempts[0].errorCode, "MALFORMED_AI_RESPONSE");
    assert.equal(result.aiMeta.attempts[0].retriedCount, 1);
  });

  it("classifies DiscoverUpstreamError MALFORMED_AI_RESPONSE and TIMEOUT as retryable", () => {
    const schemaErr = new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Missing required recommendations array."
    );
    const classifiedSchema = classifyGeminiError(schemaErr);
    assert.equal(classifiedSchema.code, "MALFORMED_AI_RESPONSE");
    assert.equal(classifiedSchema.retryable, true);

    const classifiedTimeout = classifyGeminiError(new Error("TIMEOUT: Gemini:gemini-4-hydrogen exceeded 25000ms."));
    assert.equal(classifiedTimeout.code, "TIMEOUT");
    assert.equal(classifiedTimeout.retryable, true);
  });

  it("enforces request timeout and falls back cleanly on stalled Gemini calls", async () => {
    const profile = buildValidTestProfile();
    const stalledClient: GeminiClientLike = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };

    const result = await generateCareerAgentReply(profile, "Timeout test?", [], {
      client: stalledClient,
      apiKeyAvailable: true,
      groqApiKeyAvailable: false,
      openrouterApiKeyAvailable: false,
      primaryModel: "gemini-4-hydrogen",
      secondaryModel: null,
      maxAttemptsPerModel: 1,
      timeoutMs: 25,
      sleepFn: async () => {},
    });

    assert.equal(result.aiMeta.source, "rule-based-fallback");
    assert.equal(result.aiMeta.isAiGenerated, false);
    assert.equal(result.aiMeta.attempts[0].errorCode, "TIMEOUT");
  });
});
