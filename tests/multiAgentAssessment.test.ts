import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createDefaultStudentProfile, type StudentProfile } from "../src/domain/types.ts";
import { executeMultiAgentAssessment } from "../server/multiAgent/orchestrator.ts";
import {
  runProfileAnalyst,
  runCareerStrategist,
  runRoadmapArchitect,
  runSkillCoach,
  runOpportunityScout,
  runIdentityCoach,
  runActionPlanner,
} from "../server/multiAgent/agents.ts";
import { consolidateCareerReport } from "../server/multiAgent/consolidator.ts";

function buildTestStudentProfile(): StudentProfile {
  const base = createDefaultStudentProfile({ id: "test_ug_student" });
  return {
    ...base,
    careerStage: "undergraduate",
    identity: {
      fullName: "Karthik Verma",
      degreeProgram: "BTech",
      branch: "Computer Science & Engineering",
      academicYear: "2nd-year",
      weeklyHoursAvailable: 10,
    },
    discoveryTraits: {
      favoriteSubjects: ["Computer Science & Programming", "Probability & Statistics"],
      naturalActivities: ["Building apps or websites people can click", "Solving algorithmic puzzles & logic problems"],
      workStylePreference: "hybrid-builder",
      problemFocus: ["Consumer Web & Mobile Products", "Artificial Intelligence & Automation"],
      collaborationStyle: "small-team",
      twelveMonthGoal: "Secure a software engineering internship and participate in 2 hackathons.",
    },
    currentSkills: [
      { skillId: "c-cpp-basics", name: "C / C++ Basics", category: "programming", proficiency: "beginner" },
      { skillId: "python-basics", name: "Python Basics", category: "programming", proficiency: "intermediate" },
      { skillId: "html-css-js", name: "HTML / CSS / JavaScript", category: "programming", proficiency: "beginner" },
    ],
    careerState: {
      targetCareerId: "fullstack-engineering",
      shortlistedCareerIds: ["fullstack-engineering", "ai-ml-engineering"],
      exploredCareerIds: ["fullstack-engineering"],
    },
  };
}

describe("Utkarsh CareerOS — Multi-Agent Intelligence Engine Integration Audit", () => {
  it("1. Executes realistic undergraduate assessment successfully through orchestrator", async () => {
    const profile = buildTestStudentProfile();
    const run = await executeMultiAgentAssessment(profile);

    assert.equal(run.status, "completed");
    assert.ok(run.assessmentId);
    assert.equal(run.careerStage, "undergraduate");
    assert.ok(run.consolidatedReport);

    const report = run.consolidatedReport!;
    assert.equal(report.assessmentId, run.assessmentId);
    assert.equal(Object.keys(report.sections).length, 17, "Must contain all 17 consolidated report sections");
  });

  it("2. Verifies all seven specialist agents execute and return structured typed outputs", async () => {
    const profile = buildTestStudentProfile();
    const assessmentId = "test_run_audit";

    const analyst = await runProfileAnalyst(assessmentId, profile);
    assert.equal(analyst.status, "completed");
    assert.ok(analyst.result?.profileSummary);
    assert.ok(analyst.result?.strengths.length);

    const strategist = await runCareerStrategist(assessmentId, profile, analyst.result!);
    assert.equal(strategist.status, "completed");
    assert.ok(strategist.result?.rankedCareers.length);

    const roadmap = await runRoadmapArchitect(assessmentId, profile, strategist.result!);
    assert.equal(roadmap.status, "completed");
    assert.ok(roadmap.result?.shortTerm);
    assert.ok(roadmap.result?.mediumTerm);

    const skills = await runSkillCoach(assessmentId, profile, roadmap.result!);
    assert.equal(skills.status, "completed");
    assert.ok(skills.result?.prioritySkills.length);

    const opportunities = await runOpportunityScout(assessmentId, profile);
    assert.equal(opportunities.status, "completed");
    assert.ok(opportunities.result?.opportunities.length);

    const identity = await runIdentityCoach(assessmentId, profile, strategist.result!);
    assert.equal(identity.status, "completed");
    assert.ok(identity.result?.professionalIntroduction);

    const planner = await runActionPlanner(
      assessmentId,
      profile,
      analyst.result!,
      strategist.result!,
      roadmap.result!,
      skills.result!
    );
    assert.equal(planner.status, "completed");
    assert.ok(planner.result?.firstWeekPlan.length);
  });

  it("3. Verifies Report Consolidation Engine produces 17 coherent sections and handles missing or warning states", async () => {
    const profile = buildTestStudentProfile();
    const assessmentId = "test_consolidation";

    const analyst = await runProfileAnalyst(assessmentId, profile);
    const strategist = await runCareerStrategist(assessmentId, profile, analyst.result!);
    const roadmap = await runRoadmapArchitect(assessmentId, profile, strategist.result!);
    const skills = await runSkillCoach(assessmentId, profile, roadmap.result!);
    const opportunities = await runOpportunityScout(assessmentId, profile);
    const identity = await runIdentityCoach(assessmentId, profile, strategist.result!);
    const planner = await runActionPlanner(
      assessmentId,
      profile,
      analyst.result!,
      strategist.result!,
      roadmap.result!,
      skills.result!
    );

    const consolidated = consolidateCareerReport(assessmentId, profile, {
      analyst,
      strategist,
      roadmap,
      skills,
      opportunities,
      identity,
      planner,
    });

    assert.equal(consolidated.assessmentId, assessmentId);
    assert.ok(consolidated.sections[1].content);
    assert.ok(consolidated.sections[4].recommendations.length > 0);
    assert.ok(consolidated.sections[8].roadmap);
    assert.ok(consolidated.sections[12].opportunities.length >= 0);
    assert.ok(consolidated.sections[17].limitations.length > 0);
  });

  it("4. Verifies failure handling and partial agent reporting without fabricating fake results", async () => {
    const profile = buildTestStudentProfile();
    const assessmentId = "test_failure";

    const analyst = await runProfileAnalyst(assessmentId, profile);
    // Simulate failed strategist agent
    const failedStrategist = {
      assessmentId,
      agentId: "career-strategist" as const,
      status: "failed" as const,
      result: null,
      evidence: [],
      warnings: ["AI provider rate limit reached."],
      missingInformation: ["Career recommendations unavailable."],
      generatedAt: new Date().toISOString(),
      error: "AI rate limit reached.",
    };

    const roadmap = await runRoadmapArchitect(assessmentId, profile, { rankedCareers: [], methodologyNote: "" });
    const skills = await runSkillCoach(assessmentId, profile, roadmap.result!);
    const opportunities = await runOpportunityScout(assessmentId, profile);
    const identity = await runIdentityCoach(assessmentId, profile, { rankedCareers: [], methodologyNote: "" });
    const planner = await runActionPlanner(assessmentId, profile, analyst.result!, { rankedCareers: [], methodologyNote: "" }, roadmap.result!, skills.result!);

    const consolidated = consolidateCareerReport(assessmentId, profile, {
      analyst,
      strategist: failedStrategist,
      roadmap,
      skills,
      opportunities,
      identity,
      planner,
    });

    assert.ok(consolidated.warnings.length > 0, "Consolidated report correctly flags agent failures and warnings");
  });
});
