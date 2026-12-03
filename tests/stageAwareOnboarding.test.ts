import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildConnectedCareerGraph,
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../src/domain/careerIntelligence.ts";
import {
  transitionProfileToNewStage,
  validateStageOnboardingStep,
} from "../src/domain/onboardingValidation.ts";
import {
  CAREER_STAGE_LABELS,
  createDefaultStudentProfile,
  type CareerStage,
  type Class10StageData,
  type Class12StageData,
  type PostGraduateStageData,
  type StudentProfile,
  type WorkingProfessionalStageData,
} from "../src/domain/types.ts";
import { LocalStorageProfileRepository } from "../src/repositories/LocalStorageProfileRepository.ts";
import type { StorageLike } from "../src/repositories/ProfileRepository.ts";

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

describe("CareerOS 3.0 — Five-Stage Onboarding & Adaptive Intelligence Tests", () => {
  describe("1. Stage Definitions & Default Profile Integrity", () => {
    it("recognizes all 5 distinct career stages with human-readable labels", () => {
      const stages: CareerStage[] = [
        "class-10",
        "class-12",
        "undergraduate",
        "post-graduate",
        "working-professional",
      ];

      for (const stage of stages) {
        assert.ok(CAREER_STAGE_LABELS[stage], `Missing label for stage: ${stage}`);
        assert.ok(CAREER_STAGE_LABELS[stage].length > 3);
      }
    });

    it("creates default student profile initialized with undergraduate defaults and clean stage data", () => {
      const profile = createDefaultStudentProfile({ id: "stage-test-default" });
      assert.equal(profile.careerStage, "undergraduate");
      assert.ok(profile.stageData);
      assert.equal(profile.stageData.undergraduate?.degree, "BTech");
      assert.deepEqual(profile.stageHistory, []);
    });
  });

  describe("2. Stage-Specific Onboarding Validation Rules", () => {
    it("validates Class 10 onboarding fields and rejects missing stream or favorite subjects", () => {
      const draft = createDefaultStudentProfile({ id: "draft-c10" });
      draft.careerStage = "class-10";
      draft.identity.fullName = "Aryan Verma";
      draft.stageData.class10 = {
        educationStatus: "currently-in-10th",
        board: "CBSE",
        favoriteSchoolSubjects: [],
        preferredStream: "MPC",
        careerInterests: ["Engineering"],
        locationPreference: "Hyderabad",
        languagePreference: "English",
      };

      const errorsStep2 = validateStageOnboardingStep("class-10", 2, draft);
      assert.ok(errorsStep2.favoriteSchoolSubjects, "Expected error on empty favoriteSchoolSubjects");

      draft.stageData.class10.favoriteSchoolSubjects = ["Mathematics", "Physical Science"];
      const errorsStep2Fixed = validateStageOnboardingStep("class-10", 2, draft);
      assert.equal(Object.keys(errorsStep2Fixed).length, 0);
    });

    it("validates Class 12 onboarding fields and rejects missing stream or board", () => {
      const draft = createDefaultStudentProfile({ id: "draft-c12" });
      draft.careerStage = "class-12";
      draft.identity.fullName = "Meera Nair";
      draft.stageData.class12 = {
        stream: "",
        board: "",
        completionYear: 2026,
        entranceExamInterests: [],
        preferredUgCourses: [],
        targetColleges: [],
        locationPreference: "Hyderabad",
        careerInterests: ["Software"],
      };

      const errorsStep1 = validateStageOnboardingStep("class-12", 1, draft);
      assert.ok(errorsStep1.stream, "Expected stream error on step 1");
      assert.ok(errorsStep1.board, "Expected board error on step 1");

      const c12 = draft.stageData.class12;
      assert.ok(c12);
      c12.stream = "MPC";
      c12.board = "CBSE";
      const errorsStep1Fixed = validateStageOnboardingStep("class-12", 1, draft);
      assert.equal(Object.keys(errorsStep1Fixed).length, 0);

      // Step 2 validation
      const errorsStep2 = validateStageOnboardingStep("class-12", 2, draft);
      assert.ok(errorsStep2.entranceExamInterests);

      c12.entranceExamInterests = ["JEE Main"];
      c12.preferredUgCourses = ["BTech CSE"];
      const errorsStep2Fixed = validateStageOnboardingStep("class-12", 2, draft);
      assert.equal(Object.keys(errorsStep2Fixed).length, 0);
    });

    it("validates Post-Graduate onboarding fields requiring degree and target roles", () => {
      const draft = createDefaultStudentProfile({ id: "draft-pg" });
      draft.careerStage = "post-graduate";
      draft.identity.fullName = "Suresh Reddy";
      draft.stageData.postGraduate = {
        completedDegree: "",
        specialization: "",
        graduationYear: 2024,
        existingSkills: [],
        completedProjectsSummary: "",
        workExperienceMonths: 0,
        primaryGoal: "entry-level-job",
        targetRoles: [],
      };

      const errorsStep1 = validateStageOnboardingStep("post-graduate", 1, draft);
      assert.ok(errorsStep1.completedDegree);

      const pg = draft.stageData.postGraduate;
      assert.ok(pg);
      pg.completedDegree = "BTech";
      pg.specialization = "ECE";
      const errorsStep1Fixed = validateStageOnboardingStep("post-graduate", 1, draft);
      assert.equal(Object.keys(errorsStep1Fixed).length, 0);
    });

    it("validates Working Professional onboarding fields requiring current and target role", () => {
      const draft = createDefaultStudentProfile({ id: "draft-wp" });
      draft.careerStage = "working-professional";
      draft.identity.fullName = "Ananya Sen";
      draft.stageData.workingProfessional = {
        currentRole: "",
        currentIndustry: "IT Services",
        yearsOfExperience: 3,
        currentSkills: [],
        targetRole: "",
        targetIndustry: "Product SaaS",
        transitionGoal: "switch-role",
        upskillingInterests: [],
      };

      const errorsStep1 = validateStageOnboardingStep("working-professional", 1, draft);
      assert.ok(errorsStep1.currentRole);

      const wp = draft.stageData.workingProfessional;
      assert.ok(wp);
      wp.currentRole = "QA Automation Lead";
      wp.currentIndustry = "SaaS";
      const errorsStep1Fixed = validateStageOnboardingStep("working-professional", 1, draft);
      assert.equal(Object.keys(errorsStep1Fixed).length, 0);
    });
  });

  describe("3. Stage Transitions with Complete History & Data Preservation", () => {
    it("transitions profile from Class 10 to Class 12 preserving target career and shortlist", () => {
      const profile = createDefaultStudentProfile({ id: "student-transition-test" });
      profile.careerStage = "class-10";
      profile.identity.fullName = "Aditya Rao";
      profile.careerState.targetCareerId = "fullstack-engineering";
      profile.careerState.shortlistedCareerIds = ["fullstack-engineering", "cloud-devops-engineering"];
      profile.discoveryOutputs.completedMilestoneTitles = ["Learn basic web structure"];
      profile.discoveryOutputs.completedActionIds = ["action-stream-shortlist"];
      profile.stageData = {
        class10: {
          educationStatus: "completed-10th",
          board: "Telangana State Board",
          favoriteSchoolSubjects: ["Maths", "Computers"],
          preferredStream: "MPC",
          careerInterests: ["Engineering"],
          locationPreference: "Telangana",
          languagePreference: "English",
        },
      };

      const newClass12Data: Class12StageData = {
        stream: "MPC",
        board: "Telangana State Board",
        completionYear: 2026,
        entranceExamInterests: ["JEE Main", "EAPCET"],
        preferredUgCourses: ["BTech CSE"],
        targetColleges: ["NIT Warangal"],
        locationPreference: "Hyderabad",
        careerInterests: ["Software Engineering"],
      };

      const transitioned = transitionProfileToNewStage(profile, "class-12", {
        class12: newClass12Data,
      });

      // Target career and progress must be preserved
      assert.equal(transitioned.careerStage, "class-12");
      assert.equal(transitioned.careerState.targetCareerId, "fullstack-engineering");
      assert.deepEqual(transitioned.careerState.shortlistedCareerIds, [
        "fullstack-engineering",
        "cloud-devops-engineering",
      ]);
      assert.deepEqual(transitioned.discoveryOutputs.completedMilestoneTitles, [
        "Learn basic web structure",
      ]);
      assert.deepEqual(transitioned.discoveryOutputs.completedActionIds, [
        "action-stream-shortlist",
      ]);

      // Stage history snapshot must be recorded
      const history = transitioned.stageHistory ?? [];
      assert.equal(history.length, 1);
      assert.equal(history[0]?.stage, "class-10");
      assert.ok(history[0]?.transitionedAt);
      assert.equal(transitioned.stageData.class12?.stream, "MPC");
      assert.equal(transitioned.identity.branch, "MPC (Telangana State Board)");
    });

    it("transitions from Undergraduate to Working Professional preserving intelligence state", () => {
      const profile = createDefaultStudentProfile({ id: "student-ug-to-pro" });
      profile.careerStage = "undergraduate";
      profile.identity.fullName = "Kavya Sharma";
      profile.careerState.targetCareerId = "cloud-devops-engineering";
      profile.discoveryOutputs.completedActionIds = ["action-docker-basics", "action-linux-cli"];

      const newProData: WorkingProfessionalStageData = {
        currentRole: "Junior System Admin",
        currentIndustry: "Cloud Hosting",
        yearsOfExperience: 1,
        currentSkills: ["Linux", "Bash", "Networking"],
        targetRole: "DevOps / SRE Engineer",
        targetIndustry: "Cloud Platforms",
        transitionGoal: "switch-role",
        upskillingInterests: ["Kubernetes", "Terraform", "CI/CD Pipelines"],
      };

      const transitioned = transitionProfileToNewStage(profile, "working-professional", {
        workingProfessional: newProData,
      });

      assert.equal(transitioned.careerStage, "working-professional");
      assert.equal(transitioned.careerState.targetCareerId, "cloud-devops-engineering");
      assert.deepEqual(transitioned.discoveryOutputs.completedActionIds, [
        "action-docker-basics",
        "action-linux-cli",
      ]);
      const history = transitioned.stageHistory ?? [];
      assert.equal(history.length, 1);
      assert.equal(history[0]?.stage, "undergraduate");
      assert.equal(transitioned.identity.branch, "Junior System Admin");
    });
  });

  describe("4. Stage-Specific Deterministic Career Readiness Scoring", () => {
    it("evaluates Class 10 readiness score without corporate placement criteria", () => {
      const profile = createDefaultStudentProfile({ id: "c10-score" });
      profile.careerStage = "class-10";
      profile.careerState.targetCareerId = "fullstack-engineering";
      profile.stageData = {
        class10: {
          educationStatus: "currently-in-10th",
          board: "CBSE",
          favoriteSchoolSubjects: ["Mathematics", "Physical Science", "Computer Applications"],
          preferredStream: "MPC",
          careerInterests: ["Software Engineering"],
          locationPreference: "Hyderabad",
          languagePreference: "English",
        },
      };

      const result = computeCareerReadinessScore(profile);

      assert.ok(result.overallScore >= 0 && result.overallScore <= 100);
      assert.equal(result.categories.length, 5);

      // Verify category titles are school/foundation-tailored
      const categoryTitles = result.categories.map((c) => c.title);
      assert.ok(categoryTitles.some((n) => n.includes("Subject")));
      assert.ok(categoryTitles.some((n) => n.includes("Stream")));
      assert.ok(categoryTitles.some((n) => n.includes("Exploration")));
      assert.ok(!categoryTitles.some((n) => n.toLowerCase().includes("placement")));
      assert.ok(!categoryTitles.some((n) => n.toLowerCase().includes("interview")));
    });

    it("evaluates Class 12 readiness score focused on entrance exams and admissions", () => {
      const profile = createDefaultStudentProfile({ id: "c12-score" });
      profile.careerStage = "class-12";
      profile.careerState.targetCareerId = "ai-ml-engineering";
      profile.stageData = {
        class12: {
          stream: "MPC",
          board: "CBSE",
          completionYear: 2026,
          entranceExamInterests: ["JEE Main", "JEE Advanced", "BITSAT"],
          preferredUgCourses: ["BTech AI/ML", "BTech CSE"],
          targetColleges: ["IIT Madras", "BITS Pilani"],
          locationPreference: "Hyderabad",
          careerInterests: ["Artificial Intelligence"],
        },
      };

      const result = computeCareerReadinessScore(profile);

      assert.ok(result.overallScore >= 0 && result.overallScore <= 100);
      assert.equal(result.categories.length, 5);

      const categoryTitles = result.categories.map((c) => c.title);
      assert.ok(categoryTitles.some((n) => n.includes("Entrance Exam")));
      assert.ok(categoryTitles.some((n) => n.includes("College") || n.includes("Stream")));
    });

    it("evaluates Working Professional readiness score focusing on skill delta and architectural competence", () => {
      const profile = createDefaultStudentProfile({ id: "pro-score" });
      profile.careerStage = "working-professional";
      profile.careerState.targetCareerId = "fullstack-engineering";
      profile.stageData = {
        workingProfessional: {
          currentRole: "Backend Developer",
          currentIndustry: "Fintech",
          yearsOfExperience: 4,
          currentSkills: ["Java", "Spring Boot", "PostgreSQL", "Kafka"],
          targetRole: "Full Stack Staff Engineer",
          targetIndustry: "Product SaaS",
          transitionGoal: "promotion",
          upskillingInterests: ["React", "Distributed Systems", "Cloud Native"],
        },
      };

      const result = computeCareerReadinessScore(profile);

      assert.ok(result.overallScore >= 0 && result.overallScore <= 100);
      assert.equal(result.categories.length, 5);

      const categoryTitles = result.categories.map((c) => c.title);
      assert.ok(categoryTitles.some((n) => n.includes("Skill Delta")));
      assert.ok(categoryTitles.some((n) => n.includes("Architecture") || n.includes("System")));
    });
  });

  describe("5. Stage-Specific Next Best Actions", () => {
    it("generates stage-appropriate actions for Class 10 students", () => {
      const profile = createDefaultStudentProfile({ id: "c10-actions" });
      profile.careerStage = "class-10";
      profile.careerState.targetCareerId = "fullstack-engineering";
      profile.stageData = {
        class10: {
          educationStatus: "currently-in-10th",
          board: "CBSE",
          favoriteSchoolSubjects: ["Maths", "Science"],
          preferredStream: "MPC",
          careerInterests: ["Engineering"],
          locationPreference: "Hyderabad",
          languagePreference: "English",
        },
      };

      const actions = generateNextBestActions(profile);

      assert.ok(actions.length >= 3);
      assert.ok(actions.some((a) => a.title.toLowerCase().includes("stream") || a.title.toLowerCase().includes("foundation")));
    });

    it("generates stage-appropriate actions for Working Professionals", () => {
      const profile = createDefaultStudentProfile({ id: "pro-actions" });
      profile.careerStage = "working-professional";
      profile.careerState.targetCareerId = "fullstack-engineering";
      profile.stageData = {
        workingProfessional: {
          currentRole: "Junior Developer",
          currentIndustry: "Tech",
          yearsOfExperience: 2,
          currentSkills: ["JavaScript", "HTML/CSS"],
          targetRole: "Senior Full Stack Engineer",
          targetIndustry: "Product SaaS",
          transitionGoal: "promotion",
          upskillingInterests: ["TypeScript", "System Design"],
        },
      };

      const actions = generateNextBestActions(profile);

      assert.ok(actions.length >= 3);
      assert.ok(actions.some((a) => a.title.toLowerCase().includes("delta") || a.title.toLowerCase().includes("system design") || a.title.toLowerCase().includes("production")));
    });
  });

  describe("6. Connected Career Graph Adaptation", () => {
    it("adapts career graph nodes to the user's active stage", () => {
      const profile = createDefaultStudentProfile({ id: "graph-stage-test" });
      profile.careerStage = "class-12";
      profile.careerState.targetCareerId = "ai-ml-engineering";
      profile.stageData = {
        class12: {
          stream: "MPC",
          board: "CBSE",
          completionYear: 2026,
          entranceExamInterests: ["JEE Main", "CUET"],
          preferredUgCourses: ["BTech AI"],
          targetColleges: ["IIT"],
          locationPreference: "Hyderabad",
          careerInterests: ["AI/ML"],
        },
      };

      const graph = buildConnectedCareerGraph(profile);

      assert.ok(graph.nodes.length > 0);
      assert.ok(graph.links.length > 0);

      // Verify entrance exam or admission node exists in the graph for Class 12
      const nodeLabels = graph.nodes.map((n) => n.label.toLowerCase());
      assert.ok(
        nodeLabels.some((label) => label.includes("jee") || label.includes("entrance") || label.includes("gateway") || label.includes("target")),
        `Expected entrance nodes in Class 12 graph, found: ${nodeLabels.join(", ")}`
      );
    });
  });

  describe("7. Backward Compatibility & Persistence", () => {
    it("migrates a legacy profile without careerStage to undergraduate seamlessly", async () => {
      const storage = new MemoryStorage();
      const repo = new LocalStorageProfileRepository({ storage, storageKey: "careeros_profile_v1" });

      // Save legacy json without careerStage, stageData, or stageHistory
      const legacyJson = JSON.stringify({
        id: "legacy-profile-100",
        version: "2.0.0",
        updatedAt: "2026-01-01T00:00:00.000Z",
        identity: {
          fullName: "Rahul Varma",
          degreeProgram: "BTech",
          branch: "ECE",
          academicYear: "2nd-year",
          weeklyHoursAvailable: 15,
        },
        discoveryTraits: {
          careerValues: ["high-growth"],
          preferredWorkStyles: ["independent-problem-solving"],
          interests: ["Robotics"],
          curiosityTopics: ["Sensors"],
          industryPreferences: ["Hardware"],
          strengthsSummary: "Quick learner",
          growthAreasSummary: "Needs more coding practice",
          twelveMonthGoal: "Transition to embedded systems",
        },
        careerState: {
          targetCareerId: "ai-ml-engineering",
          shortlistedCareerIds: ["ai-ml-engineering"],
          exploredCareerIds: ["ai-ml-engineering"],
        },
        currentSkills: [],
        discoveryOutputs: {
          customGoals: [],
        },
      });

      storage.setItem("careeros_profile_v1", legacyJson);

      const loaded = await repo.load();
      assert.ok(loaded);
      assert.equal(loaded.careerStage, "undergraduate");
      assert.ok(loaded.stageData.undergraduate);
      assert.equal(loaded.stageData.undergraduate?.degree, "BTech");
      assert.deepEqual(loaded.stageHistory, []);
      assert.equal(loaded.discoveryTraits.twelveMonthGoal, "Transition to embedded systems");
    });
  });
});
