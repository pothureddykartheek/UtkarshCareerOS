import type { StudentProfile } from "../../src/domain/types.ts";
import type { MultiAgentExecutionRun } from "./types.ts";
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

export async function executeMultiAgentAssessment(
  profile: StudentProfile
): Promise<MultiAgentExecutionRun> {
  const assessmentId = `run_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  const startedAt = new Date().toISOString();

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
    const analystEnv = await runProfileAnalyst(assessmentId, profile);
    run.stages[1].agents["profile-analyst"] = analystEnv;
    run.stages[1].status = "completed";

    // Stage 2: Career Strategist
    run.stages[2].status = "running";
    const strategistEnv = await runCareerStrategist(assessmentId, profile, analystEnv.result!);
    run.stages[2].agents["career-strategist"] = strategistEnv;
    run.stages[2].status = "completed";

    // Stage 3: Roadmap Architect
    run.stages[3].status = "running";
    const roadmapEnv = await runRoadmapArchitect(assessmentId, profile, strategistEnv.result!);
    run.stages[3].agents["roadmap-architect"] = roadmapEnv;
    run.stages[3].status = "completed";

    // Stage 4: Parallel Execution (Skill Coach, Opportunity Scout, Professional Identity Coach)
    run.stages[4].status = "running";
    const [skillsEnv, opportunitiesEnv, identityEnv] = await Promise.all([
      runSkillCoach(assessmentId, profile, roadmapEnv.result!),
      runOpportunityScout(assessmentId, profile),
      runIdentityCoach(assessmentId, profile, strategistEnv.result!),
    ]);
    run.stages[4].agents["skill-coach"] = skillsEnv;
    run.stages[4].agents["opportunity-scout"] = opportunitiesEnv;
    run.stages[4].agents["identity-coach"] = identityEnv;
    run.stages[4].status = "completed";

    // Stage 5: Career Action Planner
    run.stages[5].status = "running";
    const plannerEnv = await runActionPlanner(
      assessmentId,
      profile,
      analystEnv.result!,
      strategistEnv.result!,
      roadmapEnv.result!,
      skillsEnv.result!
    );
    run.stages[5].agents["action-planner"] = plannerEnv;
    run.stages[5].status = "completed";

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

    return run;
  } catch (err) {
    run.status = "failed";
    run.completedAt = new Date().toISOString();
    console.error("[MultiAgentOrchestrator] Assessment run failed:", err);
    throw err;
  }
}
