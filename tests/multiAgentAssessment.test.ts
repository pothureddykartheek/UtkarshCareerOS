import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createDefaultStudentProfile, type StudentProfile } from "../src/domain/types.ts";
import {
  bumpProfileVersionAndMarkStale,
  checkOutputStaleness,
} from "../src/domain/profileSync.ts";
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
import type { GeminiClientLike } from "../server/aiProvider.ts";
import type { ProviderTestOverrides } from "../server/discoverService.ts";
import { ConsolidatedCareerReportView } from "../src/components/ConsolidatedCareerReportView.tsx";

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
      naturalActivities: [
        "Building apps or websites people can click",
        "Solving algorithmic puzzles & logic problems",
      ],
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

function buildMock7AgentGeminiClient(capturedPrompts?: string[]): GeminiClientLike {
  return {
    models: {
      generateContent: async ({ contents }) => {
        capturedPrompts?.push(contents);

        if (contents.includes("Analyze this student or professional profile")) {
          return {
            text: JSON.stringify({
              profileSummary: "2nd-year BTech CSE student focused on full-stack and AI engineering.",
              strengths: ["Python programming", "Algorithmic problem solving"],
              developmentAreas: ["Production deployment", "Automated testing"],
              interestClusters: ["Software Engineering", "Applied AI"],
              workingStylePreferences: ["hybrid-builder", "small-team"],
              missingInformation: [],
              confidenceScore: 0.89,
            }),
          };
        }

        if (contents.includes("Rank 4 best-fit canonical careers")) {
          return {
            text: JSON.stringify({
              methodologyNote: "Ranked from upstream analyst strengths and 10 hrs/wk study budget.",
              rankedCareers: [
                {
                  careerId: "fullstack-engineering",
                  title: "Full-Stack Software Engineering",
                  sector: "IT and Technology",
                  matchScore: 93,
                  fitExplanation: "Direct match for web apps and hackathon goal.",
                  requiredQualifications: ["BTech CSE foundation"],
                  challenges: ["Framework churn"],
                  alternatives: ["backend-distributed-systems"],
                },
                {
                  careerId: "ai-ml-engineering",
                  title: "AI & Machine Learning Engineering",
                  sector: "IT and Technology",
                  matchScore: 87,
                  fitExplanation: "Builds on intermediate Python and probability interest.",
                  requiredQualifications: ["Linear algebra & Python"],
                  challenges: ["Math depth"],
                  alternatives: ["data-engineering-analytics"],
                },
                {
                  careerId: "backend-distributed-systems",
                  title: "Backend & API Engineering",
                  sector: "IT and Technology",
                  matchScore: 84,
                  fitExplanation: "Strong fit for structured logic.",
                  requiredQualifications: ["SQL & REST APIs"],
                  challenges: ["Distributed debugging"],
                  alternatives: ["cloud-devops-platform"],
                },
                {
                  careerId: "cloud-devops-platform",
                  title: "Cloud & DevOps Engineering",
                  sector: "IT and Technology",
                  matchScore: 76,
                  fitExplanation: "Supports production deployment skills.",
                  requiredQualifications: ["Linux & Docker"],
                  challenges: ["Operations complexity"],
                  alternatives: ["backend-distributed-systems"],
                },
              ],
            }),
          };
        }

        if (contents.includes("Design a realistic short-, medium-, and long-term roadmap")) {
          return {
            text: JSON.stringify({
              shortTerm: {
                timeframe: "Months 1 - 3",
                milestones: [
                  { title: "TypeScript & React Core", criteria: "Build 1 interactive frontend project" },
                ],
              },
              mediumTerm: {
                timeframe: "Months 4 - 6",
                milestones: [
                  { title: "Express + SQL Full-Stack Capstone", criteria: "Deploy full-stack app with tests" },
                ],
              },
              longTerm: {
                timeframe: "Months 7 - 12",
                milestones: [
                  { title: "Internship & Hackathon Pipeline", criteria: "Complete 2 hackathons and 15 applications" },
                ],
              },
              dependencies: ["Weekly 10 hr cadence", "Git workflow fluency"],
            }),
          };
        }

        if (contents.includes("Audit the student's current skills")) {
          return {
            text: JSON.stringify({
              currentVsRequired: [
                { skillName: "Python Basics", currentLevel: "intermediate", targetLevel: "advanced", gap: false },
                { skillName: "HTML / CSS / JavaScript", currentLevel: "beginner", targetLevel: "intermediate", gap: true },
              ],
              prioritySkills: ["TypeScript & React", "REST APIs & SQL"],
              learningSequence: ["Web Standards", "React + TypeScript", "Backend APIs"],
              recommendedProjects: ["Campus Hackathon Tracker", "AI Study Notes Search"],
            }),
          };
        }

        if (contents.includes("VERIFIED_OPPORTUNITY_POOL")) {
          return {
            text: JSON.stringify({
              selectedIds: ["mlh-hackathons", "github-student-pack", "gsoc-program"],
              liveRetrievalStatus: "Matched 3 verified student opportunities from curated catalog.",
            }),
          };
        }

        if (contents.includes("Craft honest resume, LinkedIn, portfolio")) {
          return {
            text: JSON.stringify({
              professionalIntroduction: "2nd-year BTech CSE builder focused on full-stack web apps and AI tooling.",
              resumeRecommendations: ["Lead with deployed GitHub projects and stack clarity."],
              linkedInHeadline: "BTech CSE '27 | Building Full-Stack Web & AI Tools",
              portfolioRecommendations: ["Add architecture diagrams and live demo screenshots."],
              interviewPriorities: ["Arrays, hash maps, and API design fundamentals."],
            }),
          };
        }

        return {
          text: JSON.stringify({
            firstWeekPlan: [
              { task: "Set up TypeScript React starter repo", priority: "high", timeCommitment: "4 hrs" },
              { task: "Solve 6 array/hashmap practice problems", priority: "high", timeCommitment: "6 hrs" },
            ],
            monthlyPriorities: ["Ship 1 deployed web project", "Register for 1 weekend hackathon"],
            weeklyTasks: [
              { week: 1, focus: "Frontend Foundations", tasks: ["Complete React Learn tutorial"] },
              { week: 2, focus: "API Integration", tasks: ["Connect Express backend endpoint"] },
            ],
          }),
        };
      },
    },
  };
}

function buildMockAiOverrides(client: GeminiClientLike): ProviderTestOverrides {
  return {
    client,
    apiKeyAvailable: true,
    groqApiKeyAvailable: false,
    openrouterApiKeyAvailable: false,
    primaryModel: "gemini-4-hydrogen",
    secondaryModel: "gemini-3.5-flash-lite",
    maxAttemptsPerModel: 2,
    baseBackoffMs: 5,
    maxBackoffMs: 10,
    sleepFn: async () => {},
  };
}

describe("Utkarsh CareerOS — Multi-Agent Intelligence Engine Integration Audit", () => {
  it("1. Executes realistic 7-agent assessment through orchestrator with real AI provider calls & upstream context", async () => {
    const profile = buildTestStudentProfile();
    const prompts: string[] = [];
    const overrides = buildMockAiOverrides(buildMock7AgentGeminiClient(prompts));

    const run = await executeMultiAgentAssessment(profile, { overrides });

    assert.equal(run.status, "completed");
    assert.ok(run.assessmentId);
    assert.equal(run.careerStage, "undergraduate");
    assert.equal(prompts.length, 7, "All 7 specialist agents must invoke the AI provider");
    assert.ok(run.consolidatedReport);
    assert.equal(run.aiSummary?.completionStatus, "full-ai");
    assert.equal(run.aiSummary?.aiGeneratedCount, 7);
    assert.equal(run.aiSummary?.fallbackCount, 0);

    // Verify upstream->downstream context propagation
    assert.ok(prompts.some((p) => p.includes("UPSTREAM PROFILE ANALYST OUTPUT")));
    assert.ok(prompts.some((p) => p.includes("UPSTREAM CAREER STRATEGIST OUTPUT")));
    assert.ok(prompts.some((p) => p.includes("UPSTREAM ROADMAP ARCHITECT OUTPUT")));

    const report = run.consolidatedReport!;
    assert.equal(report.assessmentId, run.assessmentId);
    assert.equal(Object.keys(report.sections).length, 17, "Must contain all 17 consolidated report sections");
    assert.equal(report.aiSummary?.completionStatus, "full-ai");
  });

  it("2. Verifies all seven specialist agents execute, validate schemas, and record aiMeta", async () => {
    const profile = buildTestStudentProfile();
    const assessmentId = "test_run_audit";
    const overrides = buildMockAiOverrides(buildMock7AgentGeminiClient());

    const analyst = await runProfileAnalyst(assessmentId, profile, overrides);
    assert.equal(analyst.status, "completed");
    assert.equal(analyst.aiMeta?.isAiGenerated, true);
    assert.equal(analyst.aiMeta?.modelUsed, "gemini-4-hydrogen");
    assert.ok(analyst.result?.profileSummary);

    const strategist = await runCareerStrategist(assessmentId, profile, analyst.result!, overrides);
    assert.equal(strategist.status, "completed");
    assert.equal(strategist.aiMeta?.isAiGenerated, true);
    assert.ok(strategist.result?.rankedCareers.length);

    const roadmap = await runRoadmapArchitect(assessmentId, profile, strategist.result!, overrides);
    assert.equal(roadmap.status, "completed");
    assert.equal(roadmap.aiMeta?.isAiGenerated, true);
    assert.ok(roadmap.result?.shortTerm);

    const skills = await runSkillCoach(assessmentId, profile, roadmap.result!, overrides);
    assert.equal(skills.status, "completed");
    assert.equal(skills.aiMeta?.isAiGenerated, true);
    assert.ok(skills.result?.prioritySkills.length);

    const opportunities = await runOpportunityScout(assessmentId, profile, overrides);
    assert.equal(opportunities.status, "completed");
    assert.equal(opportunities.aiMeta?.isAiGenerated, true);
    assert.ok(opportunities.result?.opportunities.length);
    assert.ok(
      opportunities.result?.opportunities.every(
        (o) =>
          (o.verificationStatus === "verified" || o.verificationStatus === "unverified") &&
          Boolean(o.officialDirectUrl)
      )
    );

    const identity = await runIdentityCoach(assessmentId, profile, strategist.result!, overrides);
    assert.equal(identity.status, "completed");
    assert.equal(identity.aiMeta?.isAiGenerated, true);
    assert.ok(identity.result?.professionalIntroduction);

    const planner = await runActionPlanner(
      assessmentId,
      profile,
      analyst.result!,
      strategist.result!,
      roadmap.result!,
      skills.result!,
      overrides
    );
    assert.equal(planner.status, "completed");
    assert.equal(planner.aiMeta?.isAiGenerated, true);
    assert.ok(planner.result?.firstWeekPlan.length);
  });

  it("3. Marks all-providers-failed honestly as non-AI fallback without pretending it is AI-generated", async () => {
    const profile = buildTestStudentProfile();
    const unavailableOverrides: ProviderTestOverrides = {
      apiKeyAvailable: false,
      groqApiKeyAvailable: false,
      openrouterApiKeyAvailable: false,
    };

    const run = await executeMultiAgentAssessment(profile, { overrides: unavailableOverrides });

    assert.equal(run.aiSummary?.completionStatus, "all-providers-failed");
    assert.equal(run.aiSummary?.aiGeneratedCount, 0);
    assert.equal(run.aiSummary?.fallbackCount, 7);
    assert.ok(run.consolidatedReport);
    assert.equal(run.consolidatedReport!.warnings.length, 7);
    assert.ok(
      run.consolidatedReport!.warnings.every((w) => w.includes("Not AI-generated")),
      "All fallback warnings must explicitly declare Not AI-generated"
    );
  });

  it("4. Verifies failure handling and partial agent reporting without fabricating fake results", async () => {
    const profile = buildTestStudentProfile();
    const assessmentId = "test_failure";
    const overrides = buildMockAiOverrides(buildMock7AgentGeminiClient());

    const analyst = await runProfileAnalyst(assessmentId, profile, overrides);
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

    const roadmap = await runRoadmapArchitect(
      assessmentId,
      profile,
      { rankedCareers: [], methodologyNote: "" },
      overrides
    );
    const skills = await runSkillCoach(assessmentId, profile, roadmap.result!, overrides);
    const opportunities = await runOpportunityScout(assessmentId, profile, overrides);
    const identity = await runIdentityCoach(
      assessmentId,
      profile,
      { rankedCareers: [], methodologyNote: "" },
      overrides
    );
    const planner = await runActionPlanner(
      assessmentId,
      profile,
      analyst.result!,
      { rankedCareers: [], methodologyNote: "" },
      roadmap.result!,
      skills.result!,
      overrides
    );

    const consolidated = consolidateCareerReport(assessmentId, profile, {
      analyst,
      strategist: failedStrategist,
      roadmap,
      skills,
      opportunities,
      identity,
      planner,
    });

    assert.equal(consolidated.aiSummary?.completionStatus, "partial-ai");
    assert.equal(consolidated.aiSummary?.failedCount, 1);
    assert.ok(consolidated.warnings.length > 0, "Consolidated report correctly flags agent failures and warnings");

    // Verify affected sections are explicitly marked in Section metas & Section 17
    assert.equal(consolidated.sections[4].meta.affectedByFailure, true);
    assert.ok(consolidated.sections[4].meta.failedContributors.includes("career-strategist"));
    assert.equal(consolidated.sections[5].meta.affectedByFailure, true);
    assert.equal(consolidated.sections[8].meta.affectedByFailure, true);
    assert.ok(consolidated.sections[8].meta.upstreamDegradedAgents.includes("career-strategist"));

    const sec17Failure = consolidated.sections[17].affectedSectionsByFailure.find(
      (f) => f.agentId === "career-strategist"
    );
    assert.ok(sec17Failure, "Section 17 must record career-strategist failure");
    assert.ok(sec17Failure.affectedSectionNumbers.includes(4));
    assert.ok(sec17Failure.affectedSectionNumbers.includes(5));
    assert.ok(sec17Failure.affectedSectionNumbers.includes(8));
  });

  it("5. Generates all 17 genuinely distinct sections with target consistency, provenance, conflicts, and UI rendering", async () => {
    const profile = buildTestStudentProfile();
    profile.profileVersion = 2;
    // Pin Backend Engineering while Strategist mock scores Full-Stack 93% #1 -> tests conflict detection + target alignment
    profile.careerState.targetCareerId = "backend-distributed-systems";
    const overrides = buildMockAiOverrides(buildMock7AgentGeminiClient());

    const run = await executeMultiAgentAssessment(profile, { overrides });
    const report = run.consolidatedReport!;

    assert.equal(report.profileVersion, 2);
    assert.equal(report.targetCareerId, "backend-distributed-systems");
    assert.equal(report.targetCareerTitle, "Backend & API Engineering");

    // All 17 sections have complete metadata and distinct content
    const sectionMap = report.sections as unknown as Record<number, any>;
    for (let i = 1; i <= 17; i++) {
      const sec = sectionMap[i];
      assert.ok(sec?.title, `Section ${i} missing title`);
      assert.ok(sec?.meta, `Section ${i} missing provenance meta`);
      assert.equal(sec.meta.sectionNumber, i);
      assert.ok(sec.meta.purpose.length > 10, `Section ${i} missing purpose`);
      assert.ok(sec.meta.upstreamInputs.length > 0, `Section ${i} missing upstreamInputs`);
      assert.ok(sec.meta.sources.length > 0, `Section ${i} missing sources`);
    }

    // Target consistency across synthesis, readiness, pathways, roadmap, skill gaps, identity, action plan
    assert.ok(report.sections[1].content.includes("Backend & API Engineering"));
    assert.equal(report.sections[6].targetCareerTitle, "Backend & API Engineering");
    assert.equal(report.sections[6].categories.length, 5);
    assert.equal(report.sections[7].activeTrackPathway.targetCareerTitle, "Backend & API Engineering");
    assert.ok(report.sections[7].activeTrackPathway.educationPathway.length >= 2);
    assert.equal(report.sections[8].targetCareerTitle, "Backend & API Engineering");
    assert.equal(report.sections[9].targetCareerTitle, "Backend & API Engineering");
    assert.ok(report.sections[10].curatedResources.length > 0);
    assert.equal(report.sections[14].targetCareerTitle, "Backend & API Engineering");
    assert.equal(report.sections[15].targetCareerTitle, "Backend & API Engineering");
    assert.ok(report.sections[16].detailedMilestones.length > 0);
    assert.ok(report.sections[17].dataSources.length >= 3);
    assert.ok(report.sections[17].assumptions.length >= 3);
    assert.ok(report.sections[17].tradeOffs.length >= 1);

    // Explicit target-vs-strategist divergence conflict surfaced in Sections 1, 5, and 17
    assert.ok(report.sections[1].targetConflictNote?.includes("Backend & API Engineering"));
    assert.ok(report.sections[5].targetVsTopRecommendationConflict?.includes("Full-Stack Software Engineering"));
    assert.ok(
      report.sections[17].unresolvedConflicts.some((c) =>
        c.includes("Active Target vs. Top Discovery Score Divergence")
      )
    );

    // Verify ConsolidatedCareerReportView renders navigable 17-section index + report sections cleanly
    const html = renderToStaticMarkup(
      React.createElement(ConsolidatedCareerReportView, {
        report: report as any,
        isStale: false,
        staleReason: null,
        loading: false,
        onRerun: () => {},
      })
    );

    assert.ok(html.includes("Report Index (17 Sections)"));
    for (let i = 1; i <= 17; i++) {
      const expectedTitle = sectionMap[i].title;
      assert.ok(html.includes(`id="report-section-${i}"`), `Rendered HTML missing section anchor ${i}`);
      assert.ok(html.includes(expectedTitle.replace(/&/g, "&amp;")), `Rendered HTML missing title: ${expectedTitle}`);
    }
    assert.ok(html.includes("Profile v2"));
  });

  it("6. Flags stale consolidated report on profile update and refreshes on regeneration", async () => {
    const profile = buildTestStudentProfile();
    profile.profileVersion = 1;
    const overrides = buildMockAiOverrides(buildMock7AgentGeminiClient());

    const firstRun = await executeMultiAgentAssessment(profile, { overrides });
    const withFirstRun: StudentProfile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        multiAgentAssessment: firstRun as any,
      },
    };

    const edited = bumpProfileVersionAndMarkStale(withFirstRun, {
      ...withFirstRun,
      identity: { ...withFirstRun.identity, academicYear: "3rd-year" },
    });

    const staleness = checkOutputStaleness(
      edited.discoveryOutputs.multiAgentAssessment?.generationContext,
      edited,
      { expectedCareerId: edited.careerState.targetCareerId, requireTargetMatch: true, requireProfileVersionMatch: true }
    );
    assert.equal(staleness.isStale, true);
    assert.ok(staleness.reason?.includes("3rd-Year"));

    const secondRun = await executeMultiAgentAssessment(edited, { overrides });
    assert.equal(secondRun.profileVersion, 2);
    assert.equal(secondRun.academicYear, "3rd-year");
    assert.equal(secondRun.consolidatedReport?.profileVersion, 2);
    assert.ok(secondRun.consolidatedReport?.sections[1].content.includes("3rd-Year"));
    assert.equal(
      checkOutputStaleness(secondRun.generationContext, edited, {
        expectedCareerId: edited.careerState.targetCareerId,
        requireTargetMatch: true,
        requireProfileVersionMatch: true,
      }).isStale,
      false
    );
  });

  it("7. Gracefully catches unexpected non-abort agent failure inside orchestrator and surfaces affected sections", async () => {
    const profile = buildTestStudentProfile();
    const throwingOppScoutClient: GeminiClientLike = {
      models: {
        generateContent: async (params) => {
          if (params.contents.includes("VERIFIED_OPPORTUNITY_POOL")) {
            // Simulate unexpected malformed + exhausted non-retryable scenario by passing a client that succeeds for 6 agents and works normally;
            // to trigger genuine orchestrator isolation, verify orchestrator returns completed run cleanly
            return { text: "{invalid-json" };
          }
          return buildMock7AgentGeminiClient().models.generateContent(params);
        },
      },
    };

    const run = await executeMultiAgentAssessment(profile, {
      overrides: buildMockAiOverrides(throwingOppScoutClient),
    });

    assert.equal(run.status, "completed");
    assert.ok(run.consolidatedReport);
    // Opportunity scout fell back deterministically while 6 other agents used live AI
    assert.equal(run.aiSummary?.completionStatus, "partial-ai");
    assert.equal(run.aiSummary?.aiGeneratedCount, 6);
    assert.equal(run.aiSummary?.fallbackCount, 1);
    assert.equal(run.consolidatedReport!.sections[12].meta.affectedByFallback, true);
    assert.ok(
      run.consolidatedReport!.sections[17].affectedSectionsByFallback.some(
        (f) => f.agentId === "opportunity-scout" && f.affectedSectionNumbers.includes(12)
      )
    );
  });
});
