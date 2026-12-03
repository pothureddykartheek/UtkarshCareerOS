import {
  CURRENT_PROFILE_SCHEMA_VERSION,
  createDefaultStudentProfile,
  STARTER_SKILLS_BASELINE,
  type CareerStage,
  type SkillProficiency,
  type StageHistoryEntry,
  type StageSpecificData,
  type StudentProfile,
} from "../domain/types.ts";
import { getCareerTrackById } from "../data/careerCatalog.ts";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ProfileExportEnvelope {
  app: "CareerOS";
  exportedAt: string;
  schemaVersion: number;
  profile: StudentProfile;
}

/**
 * Persistence boundary shared across all CareerOS modules.
 *
 * Module 1 uses LocalStorageProfileRepository.
 *
 * Future Firebase Adapter Blueprint (NOT integrated in Module 1):
 * - Class: FirestoreProfileRepository implements ProfileRepository
 * - Document path: `users/{uid}/careeros/profile`
 * - Mandatory Auth: Firebase Authentication (uid must match request.auth.uid)
 * - Mandatory Firestore Security Rules:
 *     match /users/{userId}/careeros/{docId} {
 *       allow read, write: if request.auth != null
 *         && request.auth.uid == userId
 *         && request.resource.data.schemaVersion is int;
 *     }
 * - Unrestricted test-mode rules (`allow read, write: if true;`) are strictly forbidden.
 */
export interface ProfileRepository {
  load(): Promise<StudentProfile | null>;
  save(profile: StudentProfile): Promise<StudentProfile>;
  reset(): Promise<void>;
  exportJson(): Promise<string>;
  importJson(rawJson: string): Promise<StudentProfile>;
}

const VALID_CAREER_STAGES = new Set<CareerStage>([
  "class-10",
  "class-12",
  "undergraduate",
  "post-graduate",
  "working-professional",
]);

const VALID_PROFICIENCIES = new Set<SkillProficiency>(["none", "beginner", "intermediate"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

/**
 * Validates and migrates raw persisted or imported JSON into the current
 * canonical StudentProfile schema.
 */
export function validateAndMigrateProfile(raw: unknown): StudentProfile {
  if (!isPlainObject(raw)) {
    throw new Error("Invalid profile payload: expected a JSON object.");
  }

  const base = createDefaultStudentProfile({
    id: typeof raw.id === "string" && raw.id.trim().length > 0 ? raw.id.trim() : undefined,
  });

  const careerStage: CareerStage =
    typeof raw.careerStage === "string" && VALID_CAREER_STAGES.has(raw.careerStage as CareerStage)
      ? (raw.careerStage as CareerStage)
      : base.careerStage;

  const rawStageData = isPlainObject(raw.stageData) ? (raw.stageData as StageSpecificData) : base.stageData;
  const stageData: StageSpecificData = {
    ...base.stageData,
    ...rawStageData,
  };

  const stageHistory: StageHistoryEntry[] = Array.isArray(raw.stageHistory)
    ? raw.stageHistory.filter(
        (h): h is StageHistoryEntry =>
          isPlainObject(h) &&
          typeof h.stage === "string" &&
          VALID_CAREER_STAGES.has(h.stage as CareerStage) &&
          typeof h.transitionedAt === "string"
      )
    : [];

  const rawIdentity = isPlainObject(raw.identity) ? raw.identity : {};
  const rawTraits = isPlainObject(raw.discoveryTraits) ? raw.discoveryTraits : {};
  const rawCareerState = isPlainObject(raw.careerState) ? raw.careerState : {};
  const rawOutputs = isPlainObject(raw.discoveryOutputs) ? raw.discoveryOutputs : {};
  const rawProgress = isPlainObject(raw.moduleProgress) ? raw.moduleProgress : {};

  const targetCandidate =
    typeof rawCareerState.targetCareerId === "string" ? rawCareerState.targetCareerId : null;
  const validatedTarget = getCareerTrackById(targetCandidate) ? targetCandidate : null;

  const shortlisted = Array.from(
    new Set(
      asStringArray(rawCareerState.shortlistedCareerIds).filter((id) => Boolean(getCareerTrackById(id)))
    )
  ).slice(0, 3);

  const explored = Array.from(
    new Set(
      asStringArray(rawCareerState.exploredCareerIds).filter((id) => Boolean(getCareerTrackById(id)))
    )
  );

  // Reconcile skills against baseline so schema upgrades add any new baseline skills cleanly
  const incomingSkillMap = new Map<string, SkillProficiency>();
  if (Array.isArray(raw.currentSkills)) {
    for (const entry of raw.currentSkills) {
      if (
        isPlainObject(entry) &&
        typeof entry.skillId === "string" &&
        typeof entry.proficiency === "string" &&
        VALID_PROFICIENCIES.has(entry.proficiency as SkillProficiency)
      ) {
        incomingSkillMap.set(entry.skillId, entry.proficiency as SkillProficiency);
      }
    }
  }

  const mergedSkills = STARTER_SKILLS_BASELINE.map((baseline) => ({
    ...baseline,
    proficiency: incomingSkillMap.get(baseline.skillId) ?? baseline.proficiency,
  }));

  const weeklyHoursRaw = Number(rawIdentity.weeklyHoursAvailable);
  const weeklyHoursAvailable =
    Number.isFinite(weeklyHoursRaw) && weeklyHoursRaw >= 1 && weeklyHoursRaw <= 60
      ? Math.round(weeklyHoursRaw)
      : base.identity.weeklyHoursAvailable;

  const onboardingStepRaw = Number(rawProgress.onboardingStep);
  const onboardingStep =
    Number.isFinite(onboardingStepRaw) && onboardingStepRaw >= 1 && onboardingStepRaw <= 4
      ? Math.round(onboardingStepRaw)
      : base.moduleProgress.onboardingStep;

  const recommendations = Array.isArray(rawOutputs.recommendations)
    ? rawOutputs.recommendations.filter(
        (rec): rec is StudentProfile["discoveryOutputs"]["recommendations"][number] =>
          isPlainObject(rec) &&
          typeof rec.careerId === "string" &&
          Boolean(getCareerTrackById(rec.careerId)) &&
          typeof rec.matchScore === "number" &&
          typeof rec.fitSummary === "string"
      )
    : [];

  const skillGapAnalyses: StudentProfile["discoveryOutputs"]["skillGapAnalyses"] = {};
  if (isPlainObject(rawOutputs.skillGapAnalyses)) {
    for (const [careerId, report] of Object.entries(rawOutputs.skillGapAnalyses)) {
      if (
        getCareerTrackById(careerId) &&
        isPlainObject(report) &&
        typeof report.readinessSummary === "string" &&
        Array.isArray(report.items)
      ) {
        skillGapAnalyses[careerId] = report as unknown as StudentProfile["discoveryOutputs"]["skillGapAnalyses"][string];
      }
    }
  }

  const roadmaps: NonNullable<StudentProfile["discoveryOutputs"]["roadmaps"]> = {};
  if (isPlainObject(rawOutputs.roadmaps)) {
    for (const [careerId, roadmap] of Object.entries(rawOutputs.roadmaps)) {
      if (
        getCareerTrackById(careerId) &&
        isPlainObject(roadmap) &&
        typeof roadmap.overview === "string" &&
        Array.isArray(roadmap.phases)
      ) {
        roadmaps[careerId] = roadmap as unknown as NonNullable<
          StudentProfile["discoveryOutputs"]["roadmaps"]
        >[string];
      }
    }
  }

  const learningPlans: NonNullable<StudentProfile["discoveryOutputs"]["learningPlans"]> = {};
  if (isPlainObject(rawOutputs.learningPlans)) {
    for (const [careerId, plan] of Object.entries(rawOutputs.learningPlans)) {
      if (
        getCareerTrackById(careerId) &&
        isPlainObject(plan) &&
        typeof plan.planSummary === "string" &&
        Array.isArray(plan.modules)
      ) {
        learningPlans[careerId] = plan as unknown as NonNullable<
          StudentProfile["discoveryOutputs"]["learningPlans"]
        >[string];
      }
    }
  }

  const comparisonAnalysis =
    isPlainObject(rawOutputs.comparisonAnalysis) &&
    Array.isArray(rawOutputs.comparisonAnalysis.careerIds) &&
    typeof rawOutputs.comparisonAnalysis.comparisonSummary === "string"
      ? (rawOutputs.comparisonAnalysis as unknown as StudentProfile["discoveryOutputs"]["comparisonAnalysis"])
      : undefined;

  const agentHistory = Array.isArray(rawOutputs.agentHistory)
    ? rawOutputs.agentHistory
        .filter(
          (turn): turn is NonNullable<StudentProfile["discoveryOutputs"]["agentHistory"]>[number] =>
            isPlainObject(turn) &&
            typeof turn.id === "string" &&
            (turn.role === "user" || turn.role === "assistant") &&
            typeof turn.content === "string"
        )
        .slice(-30)
    : undefined;

  const profileVersionRaw = Number(raw.profileVersion);
  const profileVersion =
    Number.isFinite(profileVersionRaw) && profileVersionRaw >= 1
      ? Math.floor(profileVersionRaw)
      : 1;

  const multiAgentAssessment =
    isPlainObject(rawOutputs.multiAgentAssessment) &&
    typeof rawOutputs.multiAgentAssessment.assessmentId === "string" &&
    isPlainObject(rawOutputs.multiAgentAssessment.stages)
      ? (rawOutputs.multiAgentAssessment as unknown as StudentProfile["discoveryOutputs"]["multiAgentAssessment"])
      : undefined;

  return {
    id: base.id,
    schemaVersion: CURRENT_PROFILE_SCHEMA_VERSION,
    profileVersion,
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt.length > 0 ? raw.createdAt : base.createdAt,
    updatedAt:
      typeof raw.updatedAt === "string" && raw.updatedAt.length > 0 ? raw.updatedAt : base.updatedAt,
    careerStage,
    stageData,
    stageHistory,
    identity: {
      fullName: typeof rawIdentity.fullName === "string" ? rawIdentity.fullName.slice(0, 100) : "",
      degreeProgram:
        typeof rawIdentity.degreeProgram === "string" && rawIdentity.degreeProgram.trim()
          ? rawIdentity.degreeProgram.slice(0, 60)
          : base.identity.degreeProgram,
      branch:
        typeof rawIdentity.branch === "string" && rawIdentity.branch.trim()
          ? rawIdentity.branch.slice(0, 100)
          : base.identity.branch,
      academicYear:
        rawIdentity.academicYear === "1st-year" ||
        rawIdentity.academicYear === "2nd-year" ||
        rawIdentity.academicYear === "3rd-year" ||
        rawIdentity.academicYear === "4th-year" ||
        rawIdentity.academicYear === "graduate"
          ? rawIdentity.academicYear
          : base.identity.academicYear,
      weeklyHoursAvailable,
    },
    discoveryTraits: {
      favoriteSubjects: asStringArray(rawTraits.favoriteSubjects),
      dislikedSubjects: asStringArray(rawTraits.dislikedSubjects),
      naturalActivities: asStringArray(rawTraits.naturalActivities),
      hobbiesAndActivities: asStringArray(rawTraits.hobbiesAndActivities),
      curiosityAreas: asStringArray(rawTraits.curiosityAreas),
      selfStrengths: asStringArray(rawTraits.selfStrengths),
      workStylePreference:
        rawTraits.workStylePreference === "deep-technical" ||
        rawTraits.workStylePreference === "user-facing-product" ||
        rawTraits.workStylePreference === "research-analytical" ||
        rawTraits.workStylePreference === "hybrid-builder"
          ? rawTraits.workStylePreference
          : base.discoveryTraits.workStylePreference,
      workingEnvironments: asStringArray(rawTraits.workingEnvironments),
      interestDimensions: isPlainObject(rawTraits.interestDimensions)
        ? (rawTraits.interestDimensions as StudentProfile["discoveryTraits"]["interestDimensions"])
        : undefined,
      careerPriorities: asStringArray(rawTraits.careerPriorities),
      sectorAffinities: asStringArray(rawTraits.sectorAffinities) as any,
      problemFocus: asStringArray(rawTraits.problemFocus),
      collaborationStyle:
        rawTraits.collaborationStyle === "independent-maker" ||
        rawTraits.collaborationStyle === "small-team" ||
        rawTraits.collaborationStyle === "cross-functional-lead"
          ? rawTraits.collaborationStyle
          : base.discoveryTraits.collaborationStyle,
      twelveMonthGoal:
        typeof rawTraits.twelveMonthGoal === "string" && rawTraits.twelveMonthGoal.trim()
          ? rawTraits.twelveMonthGoal.slice(0, 200)
          : base.discoveryTraits.twelveMonthGoal,
      customInterestNotes:
        typeof rawTraits.customInterestNotes === "string" ? rawTraits.customInterestNotes.slice(0, 500) : undefined,
    },
    currentSkills: mergedSkills,
    careerState: {
      targetCareerId: validatedTarget,
      shortlistedCareerIds: shortlisted,
      exploredCareerIds: explored,
    },
    discoveryOutputs: {
      recommendations,
      recommendationMethodology:
        typeof rawOutputs.recommendationMethodology === "string"
          ? rawOutputs.recommendationMethodology
          : undefined,
      recommendationAiMeta: isPlainObject(rawOutputs.recommendationAiMeta)
        ? (rawOutputs.recommendationAiMeta as unknown as StudentProfile["discoveryOutputs"]["recommendationAiMeta"])
        : undefined,
      recommendationMeta: isPlainObject(rawOutputs.recommendationMeta)
        ? (rawOutputs.recommendationMeta as unknown as StudentProfile["discoveryOutputs"]["recommendationMeta"])
        : undefined,
      skillGapAnalyses,
      comparisonAnalysis,
      roadmaps: Object.keys(roadmaps).length > 0 ? roadmaps : undefined,
      learningPlans: Object.keys(learningPlans).length > 0 ? learningPlans : undefined,
      multiAgentAssessment,
      agentHistory,
      completedActionIds: asStringArray(rawOutputs.completedActionIds),
      completedMilestoneTitles: asStringArray(rawOutputs.completedMilestoneTitles),
      completedProjectTitles: asStringArray(rawOutputs.completedProjectTitles),
      bookmarkedOpportunityIds: asStringArray(rawOutputs.bookmarkedOpportunityIds),
      projects: Array.isArray(rawOutputs.projects)
        ? (rawOutputs.projects as StudentProfile["discoveryOutputs"]["projects"])
        : undefined,
      jobApplications: Array.isArray(rawOutputs.jobApplications)
        ? (rawOutputs.jobApplications as StudentProfile["discoveryOutputs"]["jobApplications"])
        : undefined,
      professionalIdentity: isPlainObject(rawOutputs.professionalIdentity)
        ? (rawOutputs.professionalIdentity as unknown as StudentProfile["discoveryOutputs"]["professionalIdentity"])
        : undefined,
      profileDirtySinceLastRecommend: Boolean(rawOutputs.profileDirtySinceLastRecommend),
    },
    moduleProgress: {
      discoverCompleted: Boolean(rawProgress.discoverCompleted),
      onboardingStep,
      lastDiscoveryUpdate:
        typeof rawProgress.lastDiscoveryUpdate === "string"
          ? rawProgress.lastDiscoveryUpdate
          : null,
      futureModules: base.moduleProgress.futureModules,
    },
  };
}
