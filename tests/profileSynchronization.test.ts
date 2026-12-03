import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildConnectedCareerGraph,
  computeCareerReadinessScore,
} from "../src/domain/careerIntelligence.ts";
import { applyProfileEditsPreservingCareerState } from "../src/domain/onboardingValidation.ts";
import {
  buildGenerationMetadata,
  bumpProfileVersionAndMarkStale,
  checkOutputStaleness,
  formatAcademicYearLabel,
  resolveAuthoritativeTargetCareer,
  resolveAuthoritativeTargetCareerId,
} from "../src/domain/profileSync.ts";
import { createDefaultStudentProfile, type StudentProfile } from "../src/domain/types.ts";
import { LocalStorageProfileRepository } from "../src/repositories/LocalStorageProfileRepository.ts";
import type { StorageLike } from "../src/repositories/ProfileRepository.ts";
import {
  generateCareerAgentReply,
  generateCareerRecommendations,
  generateCareerRoadmap,
  generateLearningPlan,
  generateSkillGapReport,
  type ProviderTestOverrides,
} from "../server/discoverService.ts";
import { executeMultiAgentAssessment } from "../server/multiAgent/orchestrator.ts";
import type { GeminiClientLike } from "../server/aiProvider.ts";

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

function buildUnavailableAiOverrides(): ProviderTestOverrides {
  return {
    apiKeyAvailable: false,
    groqApiKeyAvailable: false,
    openrouterApiKeyAvailable: false,
  };
}

function buildMockPromptCapturing7AgentClient(capturedPrompts: string[]): GeminiClientLike {
  return {
    models: {
      generateContent: async ({ contents }) => {
        capturedPrompts.push(contents);

        if (contents.includes("Analyze this student or professional profile")) {
          return {
            text: JSON.stringify({
              profileSummary: "2nd-year BTech CSE student targeting Full-Stack and AI roles.",
              strengths: ["Python programming", "Web basics"],
              developmentAreas: ["System design", "Automated testing"],
              interestClusters: ["Software Engineering", "AI Systems"],
              workingStylePreferences: ["hybrid-builder", "small-team"],
              missingInformation: [],
              confidenceScore: 0.91,
            }),
          };
        }

        if (contents.includes("Rank 4 best-fit canonical careers")) {
          const isAiMlPinned = contents.includes("Active Authoritative Target Career: AI & Machine Learning Engineering");
          const first = isAiMlPinned
            ? {
                careerId: "ai-ml-engineering",
                title: "AI & Machine Learning Engineering",
                sector: "IT and Technology",
                matchScore: 95,
                fitExplanation: "Authoritative active target career aligned with Python and ML foundations.",
                requiredQualifications: ["BTech CSE"],
                challenges: ["Math depth"],
                alternatives: ["data-engineering-analytics"],
              }
            : {
                careerId: "fullstack-engineering",
                title: "Full-Stack Software Engineering",
                sector: "IT and Technology",
                matchScore: 94,
                fitExplanation: "Authoritative active target career aligned with 2nd-year internship goal.",
                requiredQualifications: ["BTech CSE"],
                challenges: ["Framework churn"],
                alternatives: ["backend-distributed-systems"],
              };
          const second = isAiMlPinned
            ? {
                careerId: "fullstack-engineering",
                title: "Full-Stack Software Engineering",
                sector: "IT and Technology",
                matchScore: 86,
                fitExplanation: "Strong secondary engineering track.",
                requiredQualifications: ["BTech CSE"],
                challenges: ["UI state"],
                alternatives: ["backend-distributed-systems"],
              }
            : {
                careerId: "ai-ml-engineering",
                title: "AI & Machine Learning Engineering",
                sector: "IT and Technology",
                matchScore: 85,
                fitExplanation: "Builds on Python and statistics interest.",
                requiredQualifications: ["Linear algebra"],
                challenges: ["Math depth"],
                alternatives: ["data-engineering-analytics"],
              };

          return {
            text: JSON.stringify({
              methodologyNote: "Anchored to authoritative active target career and academic year.",
              rankedCareers: [
                first,
                second,
                {
                  careerId: "backend-distributed-systems",
                  title: "Backend & API Engineering",
                  sector: "IT and Technology",
                  matchScore: 81,
                  fitExplanation: "Strong systems fundamentals.",
                  requiredQualifications: ["SQL"],
                  challenges: ["Concurrency"],
                  alternatives: ["cloud-devops-platform"],
                },
                {
                  careerId: "cloud-devops-platform",
                  title: "Cloud & DevOps Engineering",
                  sector: "IT and Technology",
                  matchScore: 76,
                  fitExplanation: "Complements production deployment skills.",
                  requiredQualifications: ["Linux"],
                  challenges: ["Operations"],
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
                milestones: [{ title: "Core Architecture Sprint", criteria: "Build deployed prototype" }],
              },
              mediumTerm: {
                timeframe: "Months 4 - 6",
                milestones: [{ title: "Production Testing & CI", criteria: "Add automated test suite" }],
              },
              longTerm: {
                timeframe: "Months 7 - 12",
                milestones: [{ title: "Internship Applications", criteria: "Submit 20 targeted applications" }],
              },
              dependencies: ["Consistent weekly schedule"],
            }),
          };
        }

        if (contents.includes("Audit the student's current skills")) {
          return {
            text: JSON.stringify({
              currentVsRequired: [
                { skillName: "Python Basics", currentLevel: "intermediate", targetLevel: "advanced", gap: false },
              ],
              prioritySkills: ["TypeScript & APIs"],
              learningSequence: ["Core APIs", "Testing"],
              recommendedProjects: ["2nd-Year Production Capstone"],
            }),
          };
        }

        if (contents.includes("VERIFIED_OPPORTUNITY_POOL")) {
          return {
            text: JSON.stringify({
              selectedIds: ["mlh-hackathons", "github-student-pack"],
              liveRetrievalStatus: "Matched 2 verified opportunities.",
            }),
          };
        }

        if (contents.includes("Craft honest resume, LinkedIn, portfolio")) {
          return {
            text: JSON.stringify({
              professionalIntroduction: "2nd-year BTech CSE builder shipping full-stack & AI projects.",
              resumeRecommendations: ["Highlight measurable project outcomes."],
              linkedInHeadline: "BTech CSE 2nd-Year | Full-Stack & AI Builder",
              portfolioRecommendations: ["Include live demo URLs."],
              interviewPriorities: ["DSA & system fundamentals"],
            }),
          };
        }

        return {
          text: JSON.stringify({
            firstWeekPlan: [{ task: "Build core module", priority: "high", timeCommitment: "5 hrs" }],
            monthlyPriorities: ["Ship milestone 1"],
            weeklyTasks: [{ week: 1, focus: "Core Setup", tasks: ["Initialize repo"] }],
          }),
        };
      },
    },
  };
}

describe("Utkarsh CareerOS — Cross-Module Profile & Target Career Synchronization", () => {
  it("1. Resolves a single authoritative target career in pinned -> shortlist -> recommendation -> catalog order", () => {
    const profile = createDefaultStudentProfile({ id: "auth-target-test" });
    profile.careerState = {
      targetCareerId: null,
      shortlistedCareerIds: [],
      exploredCareerIds: [],
    };
    profile.discoveryOutputs.recommendations = [
      {
        careerId: "ai-ml-engineering",
        matchScore: 91,
        scoreLimitationNote: "Exploratory",
        fitSummary: "Strong fit",
        whyItFits: ["Python"],
        watchOuts: ["Math"],
        firstYearFocus: "Linear algebra",
        generatedAt: new Date().toISOString(),
      },
    ];

    // Falls back to top recommendation when neither pinned nor shortlisted
    assert.equal(resolveAuthoritativeTargetCareerId(profile), "ai-ml-engineering");
    assert.equal(resolveAuthoritativeTargetCareer(profile).source, "recommendation");

    // Shortlist overrides recommendation if unpinned
    profile.careerState.shortlistedCareerIds = ["data-engineering-analytics"];
    assert.equal(resolveAuthoritativeTargetCareerId(profile), "data-engineering-analytics");
    assert.equal(resolveAuthoritativeTargetCareer(profile).source, "shortlist");

    // Explicit pinned target overrides shortlist & recommendation
    profile.careerState.targetCareerId = "fullstack-engineering";
    const resolved = resolveAuthoritativeTargetCareer(profile);
    assert.equal(resolved.careerId, "fullstack-engineering");
    assert.equal(resolved.isPinned, true);
    assert.equal(resolved.source, "pinned");
  });

  it("2. Bumps profileVersion, reconciles stageData, marks dependent outputs stale, and preserves user progress", () => {
    const prev = createDefaultStudentProfile({ id: "sync-bump-test" });
    prev.profileVersion = 1;
    prev.identity.academicYear = "1st-year";
    prev.stageData.undergraduate = {
      degree: "BTech",
      branch: "CSE",
      institution: "NIT",
      currentYear: "1st-year",
      graduationYear: 2029,
      technicalSkills: [],
      nonTechnicalSkills: [],
      careerGoals: [],
      preferredLanguages: [],
    };
    prev.careerState.targetCareerId = "fullstack-engineering";
    const mockAiMeta = {
      source: "rule-based-fallback" as const,
      isAiGenerated: false,
      modelUsed: null,
      primaryModel: "gemini-4-hydrogen",
      secondaryModel: null,
      fallbackUsed: true,
      attempts: [],
    };
    prev.discoveryOutputs = {
      ...prev.discoveryOutputs,
      recommendations: [
        {
          careerId: "fullstack-engineering",
          matchScore: 90,
          scoreLimitationNote: "Note",
          fitSummary: "Fit",
          whyItFits: ["Web"],
          watchOuts: ["Scope"],
          firstYearFocus: "1st-Year Focus: Build HTML/CSS",
          generatedAt: new Date().toISOString(),
        },
      ],
      recommendationMeta: buildGenerationMetadata(prev, "fullstack-engineering"),
      comparisonAnalysis: {
        careerIds: ["fullstack-engineering", "ai-ml-engineering"],
        bestStartingFitCareerId: "fullstack-engineering",
        comparisonSummary: "Summary",
        tradeOffHighlights: ["Tradeoff"],
        careerBreakdowns: [],
        decisionNextStep: "Next",
        resourceIds: [],
        resolvedResources: [],
        noVerifiedMatch: true,
        noMatchNotice: "None",
        generatedAt: new Date().toISOString(),
        aiMeta: mockAiMeta,
        generationContext: buildGenerationMetadata(prev, "fullstack-engineering"),
      },
      skillGapAnalyses: {
        "fullstack-engineering": {
          careerId: "fullstack-engineering",
          readinessSummary: "1st year baseline",
          items: [],
          explorationAreas: [],
          generatedAt: new Date().toISOString(),
          generationContext: buildGenerationMetadata(prev, "fullstack-engineering"),
        },
      },
      roadmaps: {
        "fullstack-engineering": {
          careerId: "fullstack-engineering",
          horizonLabel: "1st-Year Roadmap",
          overview: "Old 1st-year roadmap",
          phases: [],
          opportunityIds: [],
          resolvedOpportunities: [],
          noVerifiedMatch: true,
          generatedAt: new Date().toISOString(),
          aiMeta: mockAiMeta,
          generationContext: buildGenerationMetadata(prev, "fullstack-engineering"),
        },
      },
      learningPlans: {
        "fullstack-engineering": {
          careerId: "fullstack-engineering",
          weeklyHoursBudget: 10,
          planSummary: "Old plan",
          modules: [],
          noVerifiedMatch: true,
          generatedAt: new Date().toISOString(),
          aiMeta: mockAiMeta,
          generationContext: buildGenerationMetadata(prev, "fullstack-engineering"),
        },
      },
      multiAgentAssessment: {
        assessmentId: "run_1",
        profileId: prev.id,
        status: "completed",
        careerStage: "undergraduate",
        targetCareerId: "fullstack-engineering",
        academicYear: "1st-year",
        profileVersion: 1,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        generationContext: buildGenerationMetadata(prev, "fullstack-engineering"),
        stages: {},
      },
      bookmarkedOpportunityIds: ["gsoc-program"],
      projects: [
        {
          id: "proj_1",
          title: "Portfolio App",
          description: "Saved user project",
          technologies: ["React"],
          githubUrl: "https://github.com/example/app",
          status: "in-progress",
          milestones: [{ id: "m1", title: "Init", done: true }],
        },
      ],
      jobApplications: [
        {
          id: "app_1",
          title: "SWE Intern",
          company: "Acme",
          location: "Remote",
          status: "applied",
          appliedDate: "2026-10-01",
          notes: "Applied early",
        },
      ],
      professionalIdentity: {
        resumeSummary: "Custom saved resume summary",
        coreSkills: ["Python", "TypeScript"],
        linkedInHeadline: "Custom headline",
        interviewNotes: "Keep STAR stories crisp",
      },
      completedActionIds: ["act_1"],
      completedMilestoneTitles: ["Build Portfolio"],
      completedProjectTitles: ["Personal Portfolio & Interactive Study Tracker"],
    };

    const nextCandidate: StudentProfile = {
      ...prev,
      identity: {
        ...prev.identity,
        academicYear: "2nd-year",
      },
    };

    const bumped = bumpProfileVersionAndMarkStale(prev, nextCandidate);

    assert.equal(bumped.profileVersion, 2);
    assert.equal(bumped.identity.academicYear, "2nd-year");
    assert.equal(bumped.stageData.undergraduate?.currentYear, "2nd-year");
    assert.equal(bumped.discoveryOutputs.profileDirtySinceLastRecommend, true);
    assert.equal(bumped.discoveryOutputs.recommendationMeta?.stale, true);
    assert.ok(bumped.discoveryOutputs.recommendationMeta?.staleReason?.includes("2nd-Year"));
    assert.equal(bumped.discoveryOutputs.comparisonAnalysis?.generationContext?.stale, true);
    assert.equal(
      bumped.discoveryOutputs.skillGapAnalyses["fullstack-engineering"]?.generationContext?.stale,
      true
    );
    assert.equal(
      bumped.discoveryOutputs.roadmaps?.["fullstack-engineering"]?.generationContext?.stale,
      true
    );
    assert.equal(
      bumped.discoveryOutputs.learningPlans?.["fullstack-engineering"]?.generationContext?.stale,
      true
    );
    assert.equal(bumped.discoveryOutputs.multiAgentAssessment?.generationContext?.stale, true);

    // User progress collections must remain untouched
    assert.deepEqual(bumped.discoveryOutputs.bookmarkedOpportunityIds, ["gsoc-program"]);
    assert.equal(bumped.discoveryOutputs.projects?.[0]?.title, "Portfolio App");
    assert.equal(bumped.discoveryOutputs.jobApplications?.[0]?.company, "Acme");
    assert.equal(
      bumped.discoveryOutputs.professionalIdentity?.resumeSummary,
      "Custom saved resume summary"
    );
    assert.deepEqual(bumped.discoveryOutputs.completedActionIds, ["act_1"]);
    assert.deepEqual(bumped.discoveryOutputs.completedMilestoneTitles, ["Build Portfolio"]);
    assert.deepEqual(bumped.discoveryOutputs.completedProjectTitles, [
      "Personal Portfolio & Interactive Study Tracker",
    ]);
  });

  it("3. Race-guard metadata detects stale response generated for earlier profileVersion or academicYear", () => {
    const profileAtSubmit = createDefaultStudentProfile({ id: "race-test" });
    profileAtSubmit.profileVersion = 1;
    profileAtSubmit.identity.academicYear = "1st-year";
    profileAtSubmit.careerState.targetCareerId = "fullstack-engineering";

    const inFlightGenerationMeta = buildGenerationMetadata(
      profileAtSubmit,
      "fullstack-engineering"
    );

    // Mid-flight, student changes academic year to 2nd-year and target to ai-ml-engineering
    const editedProfile = bumpProfileVersionAndMarkStale(profileAtSubmit, {
      ...profileAtSubmit,
      identity: { ...profileAtSubmit.identity, academicYear: "2nd-year" },
      careerState: { ...profileAtSubmit.careerState, targetCareerId: "ai-ml-engineering" },
    });

    const staleness = checkOutputStaleness(inFlightGenerationMeta, editedProfile, {
      expectedCareerId: editedProfile.careerState.targetCareerId,
      requireTargetMatch: true,
      requireProfileVersionMatch: true,
    });

    assert.equal(staleness.isStale, true);
    assert.ok(staleness.reason?.includes("2nd-Year"));
  });

  it("4. Full 8-step scenario: 1st-year -> pin Full-Stack -> 2nd-year -> stale -> regenerate -> switch AI/ML -> persist & reload", async () => {
    const storage = new MemoryStorage();
    const repo = new LocalStorageProfileRepository({ storage });
    const unavailableOverrides = buildUnavailableAiOverrides();

    // Step 1: Start as 1st-year BTech CSE student and generate initial recommendations & roadmap
    let profile = createDefaultStudentProfile({ id: "e2e-sync-student" });
    profile.identity.fullName = "Ananya Rao";
    profile.identity.degreeProgram = "BTech";
    profile.identity.branch = "Computer Science & Engineering";
    profile.identity.academicYear = "1st-year";
    profile.identity.weeklyHoursAvailable = 10;
    profile.discoveryTraits.favoriteSubjects = ["Computer Science & Programming", "Mathematics"];
    profile.discoveryTraits.naturalActivities = ["Building web applications", "Solving algorithmic puzzles"];
    profile.discoveryTraits.twelveMonthGoal = "Build full-stack skills and qualify for software internships";
    profile.moduleProgress.discoverCompleted = true;

    const rec1 = await generateCareerRecommendations(profile, unavailableOverrides);
    const firstTarget = rec1.recommendations[0].careerId;
    const roadmap1 = await generateCareerRoadmap(profile, firstTarget, unavailableOverrides);
    assert.ok(roadmap1.horizonLabel.includes("1st-Year"));

    profile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        recommendations: rec1.recommendations,
        recommendationMeta: buildGenerationMetadata(profile, null),
        profileDirtySinceLastRecommend: false,
        roadmaps: {
          [firstTarget]: roadmap1,
        },
        bookmarkedOpportunityIds: ["mlh-hackathons"],
      },
    };

    // Step 2: Explicitly pin Full-Stack Software Engineering as authoritative target
    profile = bumpProfileVersionAndMarkStale(profile, {
      ...profile,
      careerState: {
        ...profile.careerState,
        targetCareerId: "fullstack-engineering",
        shortlistedCareerIds: ["fullstack-engineering", "ai-ml-engineering"],
      },
    });
    assert.equal(resolveAuthoritativeTargetCareerId(profile), "fullstack-engineering");
    assert.equal(computeCareerReadinessScore(profile).targetCareerId, "fullstack-engineering");
    assert.equal(buildConnectedCareerGraph(profile).careerId, "fullstack-engineering");

    // Step 3: Change academic year from 1st-year to 2nd-year via profile editor helper
    profile = applyProfileEditsPreservingCareerState(
      profile,
      {
        identity: { ...profile.identity, academicYear: "2nd-year" },
        discoveryTraits: profile.discoveryTraits,
        currentSkills: profile.currentSkills,
        careerStage: "undergraduate",
        stageData: {
          undergraduate: {
            ...profile.stageData.undergraduate!,
            currentYear: "2nd-year",
          },
        },
      },
      { completeDiscovery: true, onboardingStep: 3 }
    );

    // Step 4: Verify stale markers immediately warn across outputs without wiping bookmarks/target
    assert.equal(profile.identity.academicYear, "2nd-year");
    assert.equal(profile.careerState.targetCareerId, "fullstack-engineering");
    assert.deepEqual(profile.discoveryOutputs.bookmarkedOpportunityIds, ["mlh-hackathons"]);
    assert.equal(profile.discoveryOutputs.profileDirtySinceLastRecommend, true);
    assert.equal(
      checkOutputStaleness(profile.discoveryOutputs.recommendationMeta, profile).isStale,
      true
    );
    assert.equal(
      checkOutputStaleness(
        profile.discoveryOutputs.roadmaps?.[firstTarget]?.generationContext,
        profile
      ).isStale,
      true
    );

    // Step 5 & 6: Regenerate recommendations, roadmap, skill gaps, learning plan, agent reply & 7-agent assessment
    const [rec2, roadmap2, gap2, plan2, agent2] = await Promise.all([
      generateCareerRecommendations(profile, unavailableOverrides),
      generateCareerRoadmap(profile, "fullstack-engineering", unavailableOverrides),
      generateSkillGapReport(profile, "fullstack-engineering", unavailableOverrides),
      generateLearningPlan(profile, "fullstack-engineering", ["web-basics"], unavailableOverrides),
      generateCareerAgentReply(profile, "How do I prepare this year?", [], unavailableOverrides),
    ]);

    const promptsFullStack: string[] = [];
    const assessmentFullStack = await executeMultiAgentAssessment(profile, {
      overrides: {
        client: buildMockPromptCapturing7AgentClient(promptsFullStack),
        apiKeyAvailable: true,
        groqApiKeyAvailable: false,
        openrouterApiKeyAvailable: false,
        primaryModel: "gemini-4-hydrogen",
        secondaryModel: null,
        maxAttemptsPerModel: 1,
      },
    });

    // Assert every regenerated output uses 2nd-year (never 1st-year) & Full-Stack alignment
    assert.equal(rec2.generationContext?.generatedForAcademicYear, "2nd-year");
    assert.equal(rec2.generationContext?.generatedForTargetCareerId, "fullstack-engineering");
    assert.ok(
      rec2.recommendations.every((r) => !r.firstYearFocus.toLowerCase().includes("1st-year")),
      `Expected zero 1st-year copy in regenerated recommendations: ${JSON.stringify(
        rec2.recommendations.map((r) => r.firstYearFocus)
      )}`
    );
    assert.ok(roadmap2.horizonLabel.includes("2nd-Year"));
    assert.ok(!roadmap2.overview.toLowerCase().includes("1st-year"));
    assert.equal(roadmap2.generationContext?.generatedForAcademicYear, "2nd-year");
    assert.ok(gap2.report.readinessSummary.includes("2nd-Year"));
    assert.ok(plan2.planSummary.includes("2nd-Year"));
    assert.ok(agent2.directAnswer.includes("2nd-Year"));
    assert.deepEqual(agent2.referencedCareerIds, ["fullstack-engineering"]);
    assert.equal(agent2.generationContext?.generatedForTargetCareerId, "fullstack-engineering");

    assert.equal(assessmentFullStack.targetCareerId, "fullstack-engineering");
    assert.equal(assessmentFullStack.academicYear, "2nd-year");
    assert.equal(assessmentFullStack.consolidatedReport?.targetCareerId, "fullstack-engineering");
    assert.ok(
      assessmentFullStack.consolidatedReport?.sections[1]?.content.includes(
        "Full-Stack Software Engineering"
      )
    );
    assert.ok(
      assessmentFullStack.consolidatedReport?.sections[6]?.rationale.includes(
        "Full-Stack Software Engineering"
      )
    );
    assert.equal(promptsFullStack.length, 7);
    assert.ok(
      promptsFullStack.every(
        (p) =>
          p.includes("2nd-year") &&
          p.includes("Full-Stack Software Engineering")
      )
    );

    // Store regenerated outputs cleanly
    profile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        recommendations: rec2.recommendations,
        recommendationMeta: buildGenerationMetadata(profile, "fullstack-engineering"),
        profileDirtySinceLastRecommend: false,
        roadmaps: { "fullstack-engineering": roadmap2 },
        skillGapAnalyses: { "fullstack-engineering": gap2.report },
        learningPlans: { "fullstack-engineering": plan2 },
        multiAgentAssessment: {
          ...assessmentFullStack,
          generationContext: buildGenerationMetadata(profile, "fullstack-engineering"),
        },
      },
    };

    assert.equal(
      checkOutputStaleness(profile.discoveryOutputs.recommendationMeta, profile).isStale,
      false
    );
    assert.equal(
      checkOutputStaleness(profile.discoveryOutputs.multiAgentAssessment?.generationContext, profile, {
        expectedCareerId: "fullstack-engineering",
        requireTargetMatch: true,
      }).isStale,
      false
    );

    // Step 7: Switch authoritative target career to AI & Machine Learning Engineering
    profile = bumpProfileVersionAndMarkStale(profile, {
      ...profile,
      careerState: {
        ...profile.careerState,
        targetCareerId: "ai-ml-engineering",
      },
    });

    assert.equal(resolveAuthoritativeTargetCareerId(profile), "ai-ml-engineering");
    assert.equal(computeCareerReadinessScore(profile).targetCareerId, "ai-ml-engineering");
    assert.equal(buildConnectedCareerGraph(profile).careerId, "ai-ml-engineering");
    assert.equal(
      checkOutputStaleness(profile.discoveryOutputs.multiAgentAssessment?.generationContext, profile, {
        expectedCareerId: "ai-ml-engineering",
        requireTargetMatch: true,
      }).isStale,
      true
    );

    const promptsAiMl: string[] = [];
    const assessmentAiMl = await executeMultiAgentAssessment(profile, {
      overrides: {
        client: buildMockPromptCapturing7AgentClient(promptsAiMl),
        apiKeyAvailable: true,
        groqApiKeyAvailable: false,
        openrouterApiKeyAvailable: false,
        primaryModel: "gemini-4-hydrogen",
        secondaryModel: null,
        maxAttemptsPerModel: 1,
      },
    });
    assert.equal(assessmentAiMl.targetCareerId, "ai-ml-engineering");
    assert.equal(assessmentAiMl.consolidatedReport?.targetCareerId, "ai-ml-engineering");
    assert.ok(
      assessmentAiMl.consolidatedReport?.sections[1]?.content.includes(
        "AI & Machine Learning Engineering"
      )
    );
    assert.ok(
      assessmentAiMl.consolidatedReport?.sections[6]?.rationale.includes(
        "AI & Machine Learning Engineering"
      )
    );

    profile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        multiAgentAssessment: {
          ...assessmentAiMl,
          generationContext: buildGenerationMetadata(profile, "ai-ml-engineering"),
        },
      },
    };

    // Step 8: Persist & reload via LocalStorageProfileRepository and export/import JSON
    await repo.save(profile);
    const reloaded = await repo.load();
    assert.ok(reloaded);
    assert.equal(reloaded.identity.academicYear, "2nd-year");
    assert.equal(formatAcademicYearLabel(reloaded.identity.academicYear), "2nd-Year");
    assert.equal(reloaded.careerState.targetCareerId, "ai-ml-engineering");
    assert.equal(reloaded.profileVersion, profile.profileVersion);
    assert.equal(
      reloaded.discoveryOutputs.multiAgentAssessment?.targetCareerId,
      "ai-ml-engineering"
    );
    assert.deepEqual(reloaded.discoveryOutputs.bookmarkedOpportunityIds, ["mlh-hackathons"]);

    const exportedJson = await repo.exportJson();
    await repo.reset();
    const imported = await repo.importJson(exportedJson);
    assert.equal(imported.identity.academicYear, "2nd-year");
    assert.equal(imported.careerState.targetCareerId, "ai-ml-engineering");
    assert.equal(
      imported.discoveryOutputs.multiAgentAssessment?.assessmentId,
      assessmentAiMl.assessmentId
    );
  });
});
