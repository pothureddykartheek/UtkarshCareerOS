import type { StudentProfile } from "../../src/domain/types.ts";
import type { ProviderTestOverrides } from "../discoverService.ts";
import { redactSensitiveText } from "../geminiClient.ts";
import type {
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
}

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

export async function executeMultiAgentAssessment(
  profile: StudentProfile,
  options?: MultiAgentAssessmentOptions
): Promise<MultiAgentExecutionRun> {
  const assessmentId = `run_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  const startedAt = new Date().toISOString();
  const overrides = options?.overrides;

  const run: MultiAgentExecutionRun = {
    assessmentId,
    profileId: profile.id,
    careerStage: profile.careerStage,
    status: "running",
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
    const analystEnv = await runProfileAnalyst(assessmentId, profile, overrides);
    run.stages[1].agents["profile-analyst"] = analystEnv;
    run.stages[1].status = analystEnv.status === "failed" ? "failed" : "completed";

    // Stage 2: Career Strategist
    run.stages[2].status = "running";
    const analystContext = analystEnv.result ?? EMPTY_ANALYST;
    const strategistEnv = await runCareerStrategist(
      assessmentId,
      profile,
      analystContext,
      overrides
    );
    run.stages[2].agents["career-strategist"] = strategistEnv;
    run.stages[2].status = strategistEnv.status === "failed" ? "failed" : "completed";

    // Stage 3: Roadmap Architect
    run.stages[3].status = "running";
    const strategistContext = strategistEnv.result ?? EMPTY_STRATEGIST;
    const roadmapEnv = await runRoadmapArchitect(
      assessmentId,
      profile,
      strategistContext,
      overrides
    );
    run.stages[3].agents["roadmap-architect"] = roadmapEnv;
    run.stages[3].status = roadmapEnv.status === "failed" ? "failed" : "completed";

    // Stage 4: Parallel Execution (Skill Coach, Opportunity Scout, Professional Identity Coach)
    run.stages[4].status = "running";
    const roadmapContext = roadmapEnv.result ?? EMPTY_ROADMAP;
    const [skillsEnv, opportunitiesEnv, identityEnv] = await Promise.all([
      runSkillCoach(assessmentId, profile, roadmapContext, overrides),
      runOpportunityScout(assessmentId, profile, overrides),
      runIdentityCoach(assessmentId, profile, strategistContext, overrides),
    ]);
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
    const plannerEnv = await runActionPlanner(
      assessmentId,
      profile,
      analystContext,
      strategistContext,
      roadmapContext,
      skillsContext,
      overrides
    );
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
