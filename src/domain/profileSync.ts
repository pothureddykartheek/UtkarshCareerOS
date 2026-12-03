import { CAREER_CATALOG, getCareerTrackById } from "../data/careerCatalog.ts";
import type { GenerationMetadata } from "./aiTypes.ts";
import type {
  AcademicYear,
  CareerStage,
  CareerTrack,
  DiscoveryOutputs,
  StudentProfile,
} from "./types.ts";

export interface AuthoritativeTargetResolution {
  careerId: string;
  track: CareerTrack;
  isPinned: boolean;
  source: "pinned" | "shortlist" | "recommendation" | "catalog-default";
}

export interface ProfileChangeDetection {
  profileReasons: string[];
  targetChanged: boolean;
  oldTargetId: string | null;
  newTargetId: string | null;
  hasAnyRelevantChange: boolean;
}

export function formatAcademicYearLabel(academicYear?: AcademicYear | string | null): string {
  switch (academicYear) {
    case "1st-year":
      return "1st-Year";
    case "2nd-year":
      return "2nd-Year";
    case "3rd-year":
      return "3rd-Year";
    case "4th-year":
      return "4th-Year";
    case "graduate":
      return "Graduate";
    default:
      return "1st-Year";
  }
}

export function formatAcademicYearPhrase(academicYear?: AcademicYear | string | null): string {
  switch (academicYear) {
    case "1st-year":
      return "1st year";
    case "2nd-year":
      return "2nd year";
    case "3rd-year":
      return "3rd year";
    case "4th-year":
      return "4th year";
    case "graduate":
      return "graduate";
    default:
      return "current stage";
  }
}

/**
 * Single authoritative resolution of the active target career across all modules.
 */
export function resolveAuthoritativeTargetCareer(
  profile: Pick<StudentProfile, "careerState" | "discoveryOutputs">
): AuthoritativeTargetResolution {
  const pinnedId = profile.careerState?.targetCareerId ?? null;
  if (pinnedId) {
    const pinnedTrack = getCareerTrackById(pinnedId);
    if (pinnedTrack) {
      return {
        careerId: pinnedTrack.id,
        track: pinnedTrack,
        isPinned: true,
        source: "pinned",
      };
    }
  }

  for (const shortId of profile.careerState?.shortlistedCareerIds ?? []) {
    const shortTrack = getCareerTrackById(shortId);
    if (shortTrack) {
      return {
        careerId: shortTrack.id,
        track: shortTrack,
        isPinned: false,
        source: "shortlist",
      };
    }
  }

  for (const rec of profile.discoveryOutputs?.recommendations ?? []) {
    const recTrack = getCareerTrackById(rec.careerId);
    if (recTrack) {
      return {
        careerId: recTrack.id,
        track: recTrack,
        isPinned: false,
        source: "recommendation",
      };
    }
  }

  const fallbackTrack = CAREER_CATALOG[0];
  return {
    careerId: fallbackTrack.id,
    track: fallbackTrack,
    isPinned: false,
    source: "catalog-default",
  };
}

export function resolveAuthoritativeTargetCareerId(
  profile: Pick<StudentProfile, "careerState" | "discoveryOutputs">
): string {
  return resolveAuthoritativeTargetCareer(profile).careerId;
}

export function buildGenerationMetadata(
  profile: Pick<StudentProfile, "profileVersion" | "careerStage" | "identity" | "careerState" | "discoveryOutputs">,
  targetCareerIdOverride?: string | null,
  stale = false,
  staleReason?: string
): GenerationMetadata {
  return {
    generatedForProfileVersion: profile.profileVersion ?? 1,
    generatedForTargetCareerId:
      targetCareerIdOverride !== undefined
        ? targetCareerIdOverride
        : resolveAuthoritativeTargetCareerId(profile),
    generatedForAcademicYear: profile.identity.academicYear,
    generatedForStage: profile.careerStage,
    stale,
    ...(staleReason ? { staleReason } : {}),
  };
}

export function checkOutputStaleness(
  meta: GenerationMetadata | undefined | null,
  profile: Pick<StudentProfile, "profileVersion" | "careerStage" | "identity" | "careerState" | "discoveryOutputs">,
  options?: {
    expectedCareerId?: string | null;
    requireTargetMatch?: boolean;
    requireProfileVersionMatch?: boolean;
    fallbackDirty?: boolean;
    fallbackReason?: string;
  }
): { isStale: boolean; reason: string | null } {
  if (meta?.stale) {
    return {
      isStale: true,
      reason: meta.staleReason || "Profile updated since this output was generated.",
    };
  }

  if (meta?.generatedForStage && meta.generatedForStage !== profile.careerStage) {
    return {
      isStale: true,
      reason: `Career stage changed (${meta.generatedForStage} → ${profile.careerStage}) since generation.`,
    };
  }

  if (
    meta?.generatedForAcademicYear &&
    meta.generatedForAcademicYear !== profile.identity.academicYear
  ) {
    return {
      isStale: true,
      reason: `Academic year changed (${formatAcademicYearLabel(
        meta.generatedForAcademicYear
      )} → ${formatAcademicYearLabel(profile.identity.academicYear)}) since generation.`,
    };
  }

  if (
    options?.requireTargetMatch &&
    options.expectedCareerId &&
    meta?.generatedForTargetCareerId &&
    meta.generatedForTargetCareerId !== options.expectedCareerId
  ) {
    const oldTrack = getCareerTrackById(meta.generatedForTargetCareerId)?.title ?? meta.generatedForTargetCareerId;
    const newTrack = getCareerTrackById(options.expectedCareerId)?.title ?? options.expectedCareerId;
    return {
      isStale: true,
      reason: `Active target career changed (${oldTrack} → ${newTrack}) since generation.`,
    };
  }

  if (
    options?.requireProfileVersionMatch &&
    typeof meta?.generatedForProfileVersion === "number" &&
    meta.generatedForProfileVersion !== (profile.profileVersion ?? 1)
  ) {
    return {
      isStale: true,
      reason: "Profile settings changed since this output was generated.",
    };
  }

  if (!meta && options?.fallbackDirty) {
    return {
      isStale: true,
      reason: options.fallbackReason || "Profile changed since this output was generated.",
    };
  }

  return { isStale: false, reason: null };
}

function stableStringify(value: unknown): string {
  return JSON.stringify(value ?? null);
}

/**
 * Keeps identity and undergraduate stageData synchronized if either side was updated.
 */
export function reconcileIdentityAndStageData(
  prev: StudentProfile,
  next: StudentProfile
): StudentProfile {
  const nextIdentity = { ...next.identity };
  const nextStageData = { ...next.stageData };

  if (next.careerStage === "undergraduate" && nextStageData.undergraduate) {
    const ug = { ...nextStageData.undergraduate };
    const idYearChanged = nextIdentity.academicYear !== prev.identity.academicYear;
    const ugYearChanged = ug.currentYear !== prev.stageData.undergraduate?.currentYear;

    if (idYearChanged && !ugYearChanged) {
      ug.currentYear = nextIdentity.academicYear;
    } else if (ugYearChanged && !idYearChanged) {
      nextIdentity.academicYear = ug.currentYear;
    } else if (idYearChanged && ugYearChanged && ug.currentYear !== nextIdentity.academicYear) {
      ug.currentYear = nextIdentity.academicYear;
    }

    const idDegreeChanged = nextIdentity.degreeProgram !== prev.identity.degreeProgram;
    const ugDegreeChanged = ug.degree !== prev.stageData.undergraduate?.degree;
    if (idDegreeChanged && !ugDegreeChanged && nextIdentity.degreeProgram.trim()) {
      ug.degree = nextIdentity.degreeProgram;
    } else if (ugDegreeChanged && !idDegreeChanged && ug.degree.trim()) {
      nextIdentity.degreeProgram = ug.degree;
    }

    const idBranchChanged = nextIdentity.branch !== prev.identity.branch;
    const ugBranchChanged = ug.branch !== prev.stageData.undergraduate?.branch;
    if (idBranchChanged && !ugBranchChanged && nextIdentity.branch.trim()) {
      ug.branch = nextIdentity.branch;
    } else if (ugBranchChanged && !idBranchChanged && ug.branch.trim()) {
      nextIdentity.branch = ug.branch;
    }

    nextStageData.undergraduate = ug;
  }

  return {
    ...next,
    identity: nextIdentity,
    stageData: nextStageData,
  };
}

export function detectRelevantProfileChangeReasons(
  prev: StudentProfile,
  next: StudentProfile
): ProfileChangeDetection {
  const profileReasons: string[] = [];

  if (prev.careerStage !== next.careerStage) {
    profileReasons.push(`Career stage updated (${prev.careerStage} → ${next.careerStage})`);
  }

  if (prev.identity.academicYear !== next.identity.academicYear) {
    profileReasons.push(
      `Academic year updated (${formatAcademicYearLabel(prev.identity.academicYear)} → ${formatAcademicYearLabel(next.identity.academicYear)})`
    );
  }

  if (
    prev.identity.degreeProgram.trim() !== next.identity.degreeProgram.trim() ||
    prev.identity.branch.trim() !== next.identity.branch.trim()
  ) {
    profileReasons.push("Degree program or branch updated");
  }

  if (prev.identity.weeklyHoursAvailable !== next.identity.weeklyHoursAvailable) {
    profileReasons.push(
      `Weekly study hours updated (${prev.identity.weeklyHoursAvailable} → ${next.identity.weeklyHoursAvailable} hrs/wk)`
    );
  }

  if (stableStringify(prev.currentSkills) !== stableStringify(next.currentSkills)) {
    profileReasons.push("Skill proficiencies updated");
  }

  const traitKeys: Array<keyof StudentProfile["discoveryTraits"]> = [
    "favoriteSubjects",
    "dislikedSubjects",
    "naturalActivities",
    "hobbiesAndActivities",
    "curiosityAreas",
    "selfStrengths",
    "workStylePreference",
    "workingEnvironments",
    "interestDimensions",
    "careerPriorities",
    "sectorAffinities",
    "problemFocus",
    "collaborationStyle",
    "twelveMonthGoal",
    "customInterestNotes",
  ];
  const traitsChanged = traitKeys.some(
    (key) => stableStringify(prev.discoveryTraits[key]) !== stableStringify(next.discoveryTraits[key])
  );
  if (traitsChanged) {
    profileReasons.push("Interests, work style, or 12-month goals updated");
  }

  if (stableStringify(prev.stageData) !== stableStringify(next.stageData)) {
    const alreadyCoveredYearOnly =
      profileReasons.some((r) => r.startsWith("Academic year updated")) &&
      stableStringify({
        ...prev.stageData,
        undergraduate: prev.stageData.undergraduate
          ? { ...prev.stageData.undergraduate, currentYear: undefined }
          : undefined,
      }) ===
        stableStringify({
          ...next.stageData,
          undergraduate: next.stageData.undergraduate
            ? { ...next.stageData.undergraduate, currentYear: undefined }
            : undefined,
        });
    if (!alreadyCoveredYearOnly) {
      profileReasons.push("Stage-specific academic/career details updated");
    }
  }

  const oldTargetId = prev.careerState?.targetCareerId ?? null;
  const newTargetId = next.careerState?.targetCareerId ?? null;
  const targetChanged = oldTargetId !== newTargetId;

  return {
    profileReasons,
    targetChanged,
    oldTargetId,
    newTargetId,
    hasAnyRelevantChange: profileReasons.length > 0 || targetChanged,
  };
}

function markMetaStale(
  existingMeta: GenerationMetadata | undefined,
  prev: StudentProfile,
  reason: string
): GenerationMetadata {
  return {
    generatedForProfileVersion: existingMeta?.generatedForProfileVersion ?? prev.profileVersion ?? 1,
    generatedForTargetCareerId:
      existingMeta?.generatedForTargetCareerId ?? resolveAuthoritativeTargetCareerId(prev),
    generatedForAcademicYear: existingMeta?.generatedForAcademicYear ?? prev.identity.academicYear,
    generatedForStage: existingMeta?.generatedForStage ?? (prev.careerStage as CareerStage),
    stale: true,
    staleReason: reason,
  };
}

export function markDependentOutputsStale(
  outputs: DiscoveryOutputs,
  prev: StudentProfile,
  reason: string,
  options?: { targetChangeOnly?: boolean; newTargetId?: string | null }
): DiscoveryOutputs {
  const nextOutputs: DiscoveryOutputs = {
    ...outputs,
  };

  if (!options?.targetChangeOnly) {
    if (outputs.recommendations.length > 0) {
      nextOutputs.profileDirtySinceLastRecommend = true;
      nextOutputs.recommendationMeta = markMetaStale(outputs.recommendationMeta, prev, reason);
    }

    if (outputs.comparisonAnalysis) {
      nextOutputs.comparisonAnalysis = {
        ...outputs.comparisonAnalysis,
        generationContext: markMetaStale(
          outputs.comparisonAnalysis.generationContext,
          prev,
          reason
        ),
      };
    }

    if (outputs.skillGapAnalyses && Object.keys(outputs.skillGapAnalyses).length > 0) {
      const marked: DiscoveryOutputs["skillGapAnalyses"] = {};
      for (const [cid, report] of Object.entries(outputs.skillGapAnalyses)) {
        marked[cid] = {
          ...report,
          generationContext: markMetaStale(report.generationContext, prev, reason),
        };
      }
      nextOutputs.skillGapAnalyses = marked;
    }

    if (outputs.roadmaps && Object.keys(outputs.roadmaps).length > 0) {
      const marked: NonNullable<DiscoveryOutputs["roadmaps"]> = {};
      for (const [cid, roadmap] of Object.entries(outputs.roadmaps)) {
        marked[cid] = {
          ...roadmap,
          generationContext: markMetaStale(roadmap.generationContext, prev, reason),
        };
      }
      nextOutputs.roadmaps = marked;
    }

    if (outputs.learningPlans && Object.keys(outputs.learningPlans).length > 0) {
      const marked: NonNullable<DiscoveryOutputs["learningPlans"]> = {};
      for (const [cid, plan] of Object.entries(outputs.learningPlans)) {
        marked[cid] = {
          ...plan,
          generationContext: markMetaStale(plan.generationContext, prev, reason),
        };
      }
      nextOutputs.learningPlans = marked;
    }
  }

  if (outputs.multiAgentAssessment) {
    nextOutputs.multiAgentAssessment = {
      ...outputs.multiAgentAssessment,
      generationContext: markMetaStale(
        outputs.multiAgentAssessment.generationContext,
        prev,
        reason
      ),
    };
  }

  if (
    options?.targetChangeOnly &&
    options.newTargetId &&
    outputs.comparisonAnalysis &&
    !outputs.comparisonAnalysis.careerIds.includes(options.newTargetId)
  ) {
    nextOutputs.comparisonAnalysis = {
      ...outputs.comparisonAnalysis,
      generationContext: markMetaStale(
        outputs.comparisonAnalysis.generationContext,
        prev,
        reason
      ),
    };
  }

  return nextOutputs;
}

/**
 * Bumps profileVersion, reconciles identity/stageData, marks dependent outputs stale,
 * and preserves user progress collections (bookmarks, projects, applications, identity, checklists).
 */
export function bumpProfileVersionAndMarkStale(
  prev: StudentProfile,
  rawNext: StudentProfile
): StudentProfile {
  const reconciled = reconcileIdentityAndStageData(prev, rawNext);
  const diff = detectRelevantProfileChangeReasons(prev, reconciled);

  const preservedOutputs: DiscoveryOutputs = {
    ...reconciled.discoveryOutputs,
    bookmarkedOpportunityIds:
      reconciled.discoveryOutputs.bookmarkedOpportunityIds ??
      prev.discoveryOutputs.bookmarkedOpportunityIds ??
      [],
    projects: reconciled.discoveryOutputs.projects ?? prev.discoveryOutputs.projects,
    jobApplications:
      reconciled.discoveryOutputs.jobApplications ?? prev.discoveryOutputs.jobApplications,
    professionalIdentity:
      reconciled.discoveryOutputs.professionalIdentity ??
      prev.discoveryOutputs.professionalIdentity,
    completedActionIds:
      reconciled.discoveryOutputs.completedActionIds ?? prev.discoveryOutputs.completedActionIds ?? [],
    completedMilestoneTitles:
      reconciled.discoveryOutputs.completedMilestoneTitles ??
      prev.discoveryOutputs.completedMilestoneTitles ??
      [],
    completedProjectTitles:
      reconciled.discoveryOutputs.completedProjectTitles ??
      prev.discoveryOutputs.completedProjectTitles ??
      [],
  };

  if (!diff.hasAnyRelevantChange) {
    return {
      ...reconciled,
      profileVersion: Math.max(prev.profileVersion ?? 1, reconciled.profileVersion ?? 1),
      discoveryOutputs: preservedOutputs,
    };
  }

  const nextVersion = Math.max(prev.profileVersion ?? 1, reconciled.profileVersion ?? 1) + 1;

  let nextOutputs = preservedOutputs;
  if (diff.profileReasons.length > 0) {
    const reason = diff.profileReasons.join("; ");
    nextOutputs = markDependentOutputsStale(nextOutputs, prev, reason, {
      targetChangeOnly: false,
    });
  } else if (diff.targetChanged) {
    const oldTitle = diff.oldTargetId
      ? getCareerTrackById(diff.oldTargetId)?.title ?? diff.oldTargetId
      : "Unpinned";
    const newTitle = diff.newTargetId
      ? getCareerTrackById(diff.newTargetId)?.title ?? diff.newTargetId
      : "Auto-selected match";
    const reason = `Active target career changed (${oldTitle} → ${newTitle})`;
    nextOutputs = markDependentOutputsStale(nextOutputs, prev, reason, {
      targetChangeOnly: true,
      newTargetId: diff.newTargetId,
    });
  }

  return {
    ...reconciled,
    profileVersion: nextVersion,
    updatedAt: new Date().toISOString(),
    discoveryOutputs: nextOutputs,
  };
}
