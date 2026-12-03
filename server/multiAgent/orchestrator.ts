import type { StudentProfile } from "../../src/domain/types.ts";
import {
  buildGenerationMetadata,
  resolveAuthoritativeTargetCareer,
} from "../../src/domain/profileSync.ts";
import type { ProviderTestOverrides } from "../discoverService.ts";
import { redactSensitiveText } from "../geminiClient.ts";
import type {
  AgentResponseEnvelope,
  CareerStrategistResult,
  MultiAgentExecutionRun,
  ProfileAnalystResult,
  RoadmapArchitectResult,
  SkillCoachResult,
} from "./types.ts";
import {
  runProfileAnalyst,
  runCareerStrategist,
  runRoadmapArchitect,
  runSkillCoach,
  runOpportunityScout,
  runIdentityCoach,
  runActionPlanner,
} from "./agents.ts";
import { consolidateCareerReport } from "./consolidator.ts";

export interface MultiAgentAssessmentOptions {
  overrides?: ProviderTestOverrides;
  totalBudgetMs?: number;
  signal?: AbortSignal;
}

const DEFAULT_ASSESSMENT_BUDGET_MS = 90_000;

const EMPTY_ANALYST: ProfileAnalystResult = {
  profileSummary: "",
  strengths: [],
  developmentAreas: [],
  interestClusters: [],
  workingStylePreferences: [],
  missingInformation: [],
  confidenceScore: 0.5,
};

const EMPTY_STRATEGIST: CareerStrategistResult = {
  rankedCareers: [],
  methodologyNote: "",
};

const EMPTY_ROADMAP: RoadmapArchitectResult = {
  shortTerm: { timeframe: "Months 1 - 3", milestones: [] },
  mediumTerm: { timeframe: "Months 4 - 6", milestones: [] },
  longTerm: { timeframe: "Months 7 - 12", milestones: [] },
  dependencies: [],
};

const EMPTY_SKILLS: SkillCoachResult = {
  currentVsRequired: [],
  prioritySkills: [],
  learningSequence: [],
  recommendedProjects: [],
};

function isAbortErr(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (!err || typeof err !== "object") return false;
  const obj = err as { name?: unknown; code?: unknown; message?: unknown };
  return (
    obj.name === "AbortError" ||
    obj.code === "ABORTED" ||
    (typeof obj.message === "string" && obj.message.includes("ABORTED"))
  );
}

async function runAgentSafely<T>(
  assessmentId: string,
  agentId: MultiAgentExecutionRun["stages"][number]["agents"] extends Partial<Record<infer K, any>>
    ? K
    : never,
  runner: () => Promise<AgentResponseEnvelope<T>>,
  signal?: AbortSignal
): Promise<AgentResponseEnvelope<T>> {
  const startedAt = Date.now();
  try {
    return await runner();
  } catch (err) {
    if (isAbortErr(err, signal)) {
      throw err;
    }
    const errorMessage = redactSensitiveText(err) || `Agent '${agentId}' encountered an unexpected error.`;
    return {
      assessmentId,
      agentId,
      status: "failed",
      result: null,
      evidence: [],
      warnings: [errorMessage],
      missingInformation: [`Output from ${agentId} unavailable due to execution error.`],
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      error: errorMessage,
    };
  }
}

function appendUpstreamDegradationWarning<T>(
  envelope: AgentResponseEnvelope<T>,
  failedUpstreams: string[]
): AgentResponseEnvelope<T> {
  if (failedUpstreams.length === 0 || envelope.status === "failed") {
    return envelope;
  }
  return {
    ...envelope,
    warnings: [
      ...envelope.warnings,
      `Executed with degraded upstream context because ${failedUpstreams.join(", ")} failed.`,
    ],
  };
}

export async function executeMultiAgentAssessment(
  profile: StudentProfile,
  options?: MultiAgentAssessmentOptions
): Promise<MultiAgentExecutionRun> {
  const assessmentStart = Date.now();
  const assessmentId = `run_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  const startedAt = new Date().toISOString();
  const overrides = options?.overrides;
  const totalBudgetMs =
    options?.totalBudgetMs === undefined ? DEFAULT_ASSESSMENT_BUDGET_MS : options.totalBudgetMs;
  const signal = options?.signal ?? overrides?.signal;

  const getStageOverrides = (stageBudgetMs: number): ProviderTestOverrides => {
    const remainingMs = Number.isFinite(totalBudgetMs)
      ? Math.max(200, totalBudgetMs - (Date.now() - assessmentStart))
      : stageBudgetMs;
    const requestedStageBudget = overrides?.totalBudgetMs ?? stageBudgetMs;
    return {
      ...overrides,
      signal,
      totalBudgetMs: Math.min(requestedStageBudget, remainingMs),
    };
  };

  const authTarget = resolveAuthoritativeTargetCareer(profile);
  const run: MultiAgentExecutionRun = {
    assessmentId,
    profileId: profile.id,
    profileVersion: profile.profileVersion ?? 1,
    targetCareerId: authTarget.careerId,
    targetCareerTitle: authTarget.track.title,
    academicYear: profile.identity.academicYear,
    careerStage: profile.careerStage,
    status: "running",
    generationContext: buildGenerationMetadata(profile, authTarget.careerId),
    startedAt,
    stages: {
      1: { stageNumber: 1, status: "running", agents: {} },
      2: { stageNumber: 2, status: "pending", agents: {} },
      3: { stageNumber: 3, status: "pending", agents: {} },
      4: { stageNumber: 4, status: "pending", agents: {} },
      5: { stageNumber: 5, status: "pending", agents: {} },
      6: { stageNumber: 6, status: "pending", agents: {} },
    },
  };

  try {
    // Stage 1: Profile Analyst
    run.stages[1].status = "running";
    const analystEnv = await runAgentSafely(
      assessmentId,
      "profile-analyst",
      () => runProfileAnalyst(assessmentId, profile, getStageOverrides(22_000)),
      signal
    );
    run.stages[1].agents["profile-analyst"] = analystEnv;
    run.stages[1].status = analystEnv.status === "failed" ? "failed" : "completed";

    // Stage 2: Career Strategist
    run.stages[2].status = "running";
    const analystContext = analystEnv.result ?? EMPTY_ANALYST;
    const strategistRawEnv = await runAgentSafely(
      assessmentId,
      "career-strategist",
      () => runCareerStrategist(assessmentId, profile, analystContext, getStageOverrides(22_000)),
      signal
    );
    const strategistEnv = appendUpstreamDegradationWarning(
      strategistRawEnv,
      analystEnv.status === "failed" ? ["profile-analyst"] : []
    );
    run.stages[2].agents["career-strategist"] = strategistEnv;
    run.stages[2].status = strategistEnv.status === "failed" ? "failed" : "completed";

    // Stage 3: Roadmap Architect
    run.stages[3].status = "running";
    const strategistContext = strategistEnv.result ?? EMPTY_STRATEGIST;
    const roadmapRawEnv = await runAgentSafely(
      assessmentId,
      "roadmap-architect",
      () => runRoadmapArchitect(assessmentId, profile, strategistContext, getStageOverrides(22_000)),
      signal
    );
    const roadmapEnv = appendUpstreamDegradationWarning(
      roadmapRawEnv,
      strategistEnv.status === "failed" ? ["career-strategist"] : []
    );
    run.stages[3].agents["roadmap-architect"] = roadmapEnv;
    run.stages[3].status = roadmapEnv.status === "failed" ? "failed" : "completed";

    // Stage 4: Parallel Execution (Skill Coach, Opportunity Scout, Professional Identity Coach)
    run.stages[4].status = "running";
    const roadmapContext = roadmapEnv.result ?? EMPTY_ROADMAP;
    const stage4Overrides = getStageOverrides(24_000);
    const [skillsRawEnv, opportunitiesEnv, identityRawEnv] = await Promise.all([
      runAgentSafely(
        assessmentId,
        "skill-coach",
        () => runSkillCoach(assessmentId, profile, roadmapContext, stage4Overrides),
        signal
      ),
      runAgentSafely(
        assessmentId,
        "opportunity-scout",
        () => runOpportunityScout(assessmentId, profile, stage4Overrides),
        signal
      ),
      runAgentSafely(
        assessmentId,
        "identity-coach",
        () => runIdentityCoach(assessmentId, profile, strategistContext, stage4Overrides),
        signal
      ),
    ]);
    const skillsEnv = appendUpstreamDegradationWarning(
      skillsRawEnv,
      roadmapEnv.status === "failed" ? ["roadmap-architect"] : []
    );
    const identityEnv = appendUpstreamDegradationWarning(
      identityRawEnv,
      strategistEnv.status === "failed" ? ["career-strategist"] : []
    );
    run.stages[4].agents["skill-coach"] = skillsEnv;
    run.stages[4].agents["opportunity-scout"] = opportunitiesEnv;
    run.stages[4].agents["identity-coach"] = identityEnv;
    run.stages[4].status =
      skillsEnv.status === "failed" ||
      opportunitiesEnv.status === "failed" ||
      identityEnv.status === "failed"
        ? "failed"
        : "completed";

    // Stage 5: Career Action Planner
    run.stages[5].status = "running";
    const skillsContext = skillsEnv.result ?? EMPTY_SKILLS;
    const plannerRawEnv = await runAgentSafely(
      assessmentId,
      "action-planner",
      () =>
        runActionPlanner(
          assessmentId,
          profile,
          analystContext,
          strategistContext,
          roadmapContext,
          skillsContext,
          getStageOverrides(22_000)
        ),
      signal
    );
    const plannerFailedUpstreams = [
      analystEnv.status === "failed" ? "profile-analyst" : null,
      strategistEnv.status === "failed" ? "career-strategist" : null,
      roadmapEnv.status === "failed" ? "roadmap-architect" : null,
      skillsEnv.status === "failed" ? "skill-coach" : null,
    ].filter((x): x is string => Boolean(x));
    const plannerEnv = appendUpstreamDegradationWarning(plannerRawEnv, plannerFailedUpstreams);
    run.stages[5].agents["action-planner"] = plannerEnv;
    run.stages[5].status = plannerEnv.status === "failed" ? "failed" : "completed";

    // Stage 6: Report Consolidation Engine
    run.stages[6].status = "running";
    const consolidatedReport = consolidateCareerReport(assessmentId, profile, {
      analyst: analystEnv,
      strategist: strategistEnv,
      roadmap: roadmapEnv,
      skills: skillsEnv,
      opportunities: opportunitiesEnv,
      identity: identityEnv,
      planner: plannerEnv,
    });
    run.stages[6].status = "completed";

    run.status = "completed";
    run.completedAt = new Date().toISOString();
    run.consolidatedReport = consolidatedReport;
    run.aiSummary = consolidatedReport.aiSummary;

    return run;
  } catch (err) {
    run.status = "failed";
    run.completedAt = new Date().toISOString();
    console.error("[MultiAgentOrchestrator] Assessment run failed:", redactSensitiveText(err));
    throw err;
  }
}
