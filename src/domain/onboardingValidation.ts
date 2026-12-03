import {
  CAREER_STAGE_LABELS,
  type CareerStage,
  type Class10StageData,
  type Class12StageData,
  type DiscoveryTraits,
  type PostGraduateStageData,
  type StageHistoryEntry,
  type StageSpecificData,
  type StudentIdentity,
  type StudentProfile,
  type StudentSkillEntry,
  type UndergraduateStageData,
  type WorkingProfessionalStageData,
} from "./types.ts";
import { bumpProfileVersionAndMarkStale } from "./profileSync.ts";

export type StepValidationErrors = Record<string, string>;

// ---------- Legacy 4-Step Validators (Preserved for backward compatibility) ----------

export function validateStep1(identity: StudentIdentity): StepValidationErrors {
  const errors: StepValidationErrors = {};

  if (!identity.fullName.trim() || identity.fullName.trim().length < 2) {
    errors.fullName = "Please enter your full name (at least 2 characters).";
  }
  if (!identity.degreeProgram.trim()) {
    errors.degreeProgram = "Please enter your degree program (e.g., BTech).";
  }
  if (!identity.branch.trim()) {
    errors.branch = "Please enter your branch or major.";
  }
  if (
    !Number.isFinite(identity.weeklyHoursAvailable) ||
    identity.weeklyHoursAvailable < 1 ||
    identity.weeklyHoursAvailable > 60
  ) {
    errors.weeklyHoursAvailable = "Enter a realistic study budget between 1 and 60 hours per week.";
  }

  return errors;
}

export function validateStep2(traits: DiscoveryTraits): StepValidationErrors {
  const errors: StepValidationErrors = {};

  if (traits.favoriteSubjects.length === 0) {
    errors.favoriteSubjects = "Select at least 1 favorite subject so we can match your strengths.";
  }
  if (traits.naturalActivities.length === 0) {
    errors.naturalActivities = "Select at least 1 activity you naturally enjoy.";
  }

  return errors;
}

export function validateStep3(_skills: StudentSkillEntry[]): StepValidationErrors {
  return {};
}

export function validateStep4(traits: DiscoveryTraits): StepValidationErrors {
  const errors: StepValidationErrors = {};

  if (traits.problemFocus.length === 0) {
    errors.problemFocus = "Choose at least 1 problem area that interests you.";
  }
  if (!traits.twelveMonthGoal.trim() || traits.twelveMonthGoal.trim().length < 8) {
    errors.twelveMonthGoal = "Select or write a 12-month goal (at least 8 characters).";
  }

  return errors;
}

export function validateOnboardingStep(
  step: number,
  profile: Pick<StudentProfile, "identity" | "discoveryTraits" | "currentSkills">
): StepValidationErrors {
  switch (step) {
    case 1:
      return validateStep1(profile.identity);
    case 2:
      return validateStep2(profile.discoveryTraits);
    case 3:
      return validateStep3(profile.currentSkills);
    case 4:
      return validateStep4(profile.discoveryTraits);
    default:
      return {};
  }
}

// ---------- Stage-Specific Onboarding Step Validators ----------

export function validateClass10Step(
  step: number,
  draft: StudentProfile
): StepValidationErrors {
  const errors: StepValidationErrors = {};
  const c10 = draft.stageData.class10;

  if (step === 1) {
    if (!draft.identity.fullName.trim() || draft.identity.fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!c10?.preferredStream) {
      errors.preferredStream = "Please select your preferred 10+2 stream or diploma option.";
    }
    if (!c10?.educationStatus?.trim()) {
      errors.educationStatus = "Please select your current Class 10 status.";
    }
  } else if (step === 2) {
    if (!c10?.favoriteSchoolSubjects || c10.favoriteSchoolSubjects.length === 0) {
      errors.favoriteSchoolSubjects = "Select at least 1 favourite school subject.";
    }
  } else if (step === 3) {
    if (!c10?.careerInterests || c10.careerInterests.length === 0) {
      errors.careerInterests = "Select at least 1 career interest area.";
    }
    const hrs = draft.identity.weeklyHoursAvailable;
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 60) {
      errors.weeklyHoursAvailable = "Enter weekly study hours between 1 and 60.";
    }
    if (!draft.discoveryTraits.twelveMonthGoal.trim() || draft.discoveryTraits.twelveMonthGoal.trim().length < 8) {
      errors.twelveMonthGoal = "Enter a goal of at least 8 characters.";
    }
  }

  return errors;
}

export function validateClass12Step(
  step: number,
  draft: StudentProfile
): StepValidationErrors {
  const errors: StepValidationErrors = {};
  const c12 = draft.stageData.class12;

  if (step === 1) {
    if (!draft.identity.fullName.trim() || draft.identity.fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!c12?.stream?.trim()) {
      errors.stream = "Please select your intermediate/12th stream.";
    }
    if (!c12?.board?.trim()) {
      errors.board = "Please enter your board of examination.";
    }
  } else if (step === 2) {
    if (!c12?.entranceExamInterests || c12.entranceExamInterests.length === 0) {
      errors.entranceExamInterests = "Select at least 1 entrance exam of interest.";
    }
    if (!c12?.preferredUgCourses || c12.preferredUgCourses.length === 0) {
      errors.preferredUgCourses = "Select at least 1 preferred undergraduate course.";
    }
  } else if (step === 3) {
    if (!c12?.careerInterests || c12.careerInterests.length === 0) {
      errors.careerInterests = "Select at least 1 career interest.";
    }
    const hrs = draft.identity.weeklyHoursAvailable;
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 60) {
      errors.weeklyHoursAvailable = "Enter weekly study hours between 1 and 60.";
    }
    if (!draft.discoveryTraits.twelveMonthGoal.trim() || draft.discoveryTraits.twelveMonthGoal.trim().length < 8) {
      errors.twelveMonthGoal = "Enter a goal of at least 8 characters.";
    }
  }

  return errors;
}

export function validateUndergraduateStep(
  step: number,
  draft: StudentProfile
): StepValidationErrors {
  const errors: StepValidationErrors = {};
  const ug = draft.stageData.undergraduate;

  if (step === 1) {
    if (!draft.identity.fullName.trim() || draft.identity.fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!ug?.degree?.trim()) {
      errors.degree = "Please specify your degree program (e.g. BTech, BSc).";
    }
    if (!ug?.branch?.trim()) {
      errors.branch = "Please specify your branch or major.";
    }
  } else if (step === 2) {
    if (!draft.currentSkills || draft.currentSkills.length === 0) {
      errors.currentSkills = "Please configure your technical baseline skills.";
    }
  } else if (step === 3) {
    if (!draft.discoveryTraits.problemFocus || draft.discoveryTraits.problemFocus.length === 0) {
      errors.problemFocus = "Select at least 1 problem focus area.";
    }
    const hrs = draft.identity.weeklyHoursAvailable;
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 60) {
      errors.weeklyHoursAvailable = "Enter weekly study hours between 1 and 60.";
    }
    if (!draft.discoveryTraits.twelveMonthGoal.trim() || draft.discoveryTraits.twelveMonthGoal.trim().length < 8) {
      errors.twelveMonthGoal = "Enter a 12-month goal of at least 8 characters.";
    }
  }

  return errors;
}

export function validatePostGraduateStep(
  step: number,
  draft: StudentProfile
): StepValidationErrors {
  const errors: StepValidationErrors = {};
  const pg = draft.stageData.postGraduate;

  if (step === 1) {
    if (!draft.identity.fullName.trim() || draft.identity.fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!pg?.completedDegree?.trim()) {
      errors.completedDegree = "Please specify your completed degree.";
    }
    if (!pg?.specialization?.trim()) {
      errors.specialization = "Please specify your specialization.";
    }
  } else if (step === 2) {
    if (!pg?.existingSkills || pg.existingSkills.length === 0) {
      errors.existingSkills = "Select or enter at least 1 existing skill.";
    }
  } else if (step === 3) {
    if (!pg?.targetRoles || pg.targetRoles.length === 0) {
      errors.targetRoles = "Select at least 1 target role or goal.";
    }
    const hrs = draft.identity.weeklyHoursAvailable;
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 60) {
      errors.weeklyHoursAvailable = "Enter weekly preparation hours between 1 and 60.";
    }
    if (!draft.discoveryTraits.twelveMonthGoal.trim() || draft.discoveryTraits.twelveMonthGoal.trim().length < 8) {
      errors.twelveMonthGoal = "Enter a goal of at least 8 characters.";
    }
  }

  return errors;
}

export function validateWorkingProfessionalStep(
  step: number,
  draft: StudentProfile
): StepValidationErrors {
  const errors: StepValidationErrors = {};
  const wp = draft.stageData.workingProfessional;

  if (step === 1) {
    if (!draft.identity.fullName.trim() || draft.identity.fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!wp?.currentRole?.trim()) {
      errors.currentRole = "Please specify your current job title or role.";
    }
    if (!wp?.currentIndustry?.trim()) {
      errors.currentIndustry = "Please specify your current industry.";
    }
  } else if (step === 2) {
    if (!wp?.currentSkills || wp.currentSkills.length === 0) {
      errors.currentSkills = "Enter at least 1 current skill.";
    }
    if (!wp?.targetRole?.trim()) {
      errors.targetRole = "Please enter your target role.";
    }
  } else if (step === 3) {
    if (!wp?.upskillingInterests || wp.upskillingInterests.length === 0) {
      errors.upskillingInterests = "Select at least 1 upskilling interest.";
    }
    const hrs = draft.identity.weeklyHoursAvailable;
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 60) {
      errors.weeklyHoursAvailable = "Enter weekly study hours between 1 and 60.";
    }
    if (!draft.discoveryTraits.twelveMonthGoal.trim() || draft.discoveryTraits.twelveMonthGoal.trim().length < 8) {
      errors.twelveMonthGoal = "Enter a goal of at least 8 characters.";
    }
  }

  return errors;
}

export function validateStageOnboardingStep(
  stage: CareerStage,
  step: number,
  draft: StudentProfile
): StepValidationErrors {
  switch (stage) {
    case "class-10":
      return validateClass10Step(step, draft);
    case "class-12":
      return validateClass12Step(step, draft);
    case "undergraduate":
      return validateUndergraduateStep(step, draft);
    case "post-graduate":
      return validatePostGraduateStep(step, draft);
    case "working-professional":
      return validateWorkingProfessionalStep(step, draft);
    default:
      return {};
  }
}

// ---------- Stage Transition & Profile Update Helpers ----------

export function transitionProfileToNewStage(
  profile: StudentProfile,
  newStage: CareerStage,
  newStageData?: Partial<StageSpecificData>
): StudentProfile {
  if (profile.careerStage === newStage && !newStageData) return profile;

  const historyEntry: StageHistoryEntry = {
    stage: profile.careerStage,
    transitionedAt: new Date().toISOString(),
    stageDataSnapshot: JSON.parse(JSON.stringify(profile.stageData)),
  };

  const nextHistory = profile.careerStage !== newStage
    ? [...(profile.stageHistory ?? []), historyEntry]
    : (profile.stageHistory ?? []);

  const mergedStageData: StageSpecificData = {
    ...profile.stageData,
    ...(newStageData ?? {}),
  };

  // Update identity degree & branch seamlessly for backend API compatibility
  const updatedIdentity = { ...profile.identity };
  if (newStage === "class-10") {
    const stream = mergedStageData.class10?.preferredStream || "MPC";
    updatedIdentity.degreeProgram = `Class 10 (${stream})`;
    updatedIdentity.branch = `${stream} Stream`;
  } else if (newStage === "class-12") {
    const stream = mergedStageData.class12?.stream || "MPC";
    const board = mergedStageData.class12?.board || "State Board";
    updatedIdentity.degreeProgram = "Intermediate / Class 12";
    updatedIdentity.branch = `${stream} (${board})`;
  } else if (newStage === "undergraduate") {
    updatedIdentity.degreeProgram = mergedStageData.undergraduate?.degree || "BTech";
    updatedIdentity.branch = mergedStageData.undergraduate?.branch || "Computer Science & Engineering";
  } else if (newStage === "post-graduate") {
    updatedIdentity.degreeProgram = `${mergedStageData.postGraduate?.completedDegree || "BTech"} Graduate`;
    updatedIdentity.branch = mergedStageData.postGraduate?.specialization || "Engineering";
  } else if (newStage === "working-professional") {
    updatedIdentity.degreeProgram = "Working Professional";
    updatedIdentity.branch = mergedStageData.workingProfessional?.currentRole || "Technology";
  }

  const nextProfile: StudentProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
    careerStage: newStage,
    stageData: mergedStageData,
    stageHistory: nextHistory,
    identity: updatedIdentity,
    discoveryOutputs: {
      ...profile.discoveryOutputs,
      profileDirtySinceLastRecommend: true,
    },
    moduleProgress: {
      ...profile.moduleProgress,
      lastDiscoveryUpdate: new Date().toISOString(),
    },
  };

  return bumpProfileVersionAndMarkStale(profile, nextProfile);
}

export function applyProfileEditsPreservingCareerState(
  existing: StudentProfile,
  draft: {
    identity: StudentIdentity;
    discoveryTraits: DiscoveryTraits;
    currentSkills: StudentSkillEntry[];
    careerStage?: CareerStage;
    stageData?: StageSpecificData;
  },
  options: {
    completeDiscovery: boolean;
    onboardingStep: number;
  }
): StudentProfile {
  const now = new Date().toISOString();
  const hasExistingRecommendations =
    existing.discoveryOutputs.recommendations.length > 0;

  const careerStage = draft.careerStage ?? existing.careerStage;
  const stageData = draft.stageData
    ? { ...existing.stageData, ...draft.stageData }
    : existing.stageData;

  // Record history entry if stage changed
  let stageHistory = existing.stageHistory ?? [];
  if (draft.careerStage && draft.careerStage !== existing.careerStage) {
    stageHistory = [
      ...stageHistory,
      {
        stage: existing.careerStage,
        transitionedAt: now,
        stageDataSnapshot: JSON.parse(JSON.stringify(existing.stageData)),
      },
    ];
  }

  const nextProfile: StudentProfile = {
    ...existing,
    updatedAt: now,
    careerStage,
    stageData,
    stageHistory,
    identity: {
      ...draft.identity,
      fullName: draft.identity.fullName.trim(),
      degreeProgram: draft.identity.degreeProgram.trim() || existing.identity.degreeProgram,
      branch: draft.identity.branch.trim() || existing.identity.branch,
    },
    discoveryTraits: {
      ...draft.discoveryTraits,
      favoriteSubjects: [...draft.discoveryTraits.favoriteSubjects],
      naturalActivities: [...draft.discoveryTraits.naturalActivities],
      problemFocus: [...draft.discoveryTraits.problemFocus],
      twelveMonthGoal: draft.discoveryTraits.twelveMonthGoal.trim(),
    },
    currentSkills: draft.currentSkills.map((s) => ({ ...s })),
    // Explicitly preserve shortlist, target career, bookmarks, projects, jobs, identity, checklists
    careerState: {
      targetCareerId: existing.careerState.targetCareerId,
      shortlistedCareerIds: [...existing.careerState.shortlistedCareerIds],
      exploredCareerIds: [...existing.careerState.exploredCareerIds],
    },
    discoveryOutputs: {
      ...existing.discoveryOutputs,
      completedActionIds: existing.discoveryOutputs.completedActionIds
        ? [...existing.discoveryOutputs.completedActionIds]
        : [],
      completedMilestoneTitles: existing.discoveryOutputs.completedMilestoneTitles
        ? [...existing.discoveryOutputs.completedMilestoneTitles]
        : [],
      completedProjectTitles: existing.discoveryOutputs.completedProjectTitles
        ? [...existing.discoveryOutputs.completedProjectTitles]
        : [],
      bookmarkedOpportunityIds: existing.discoveryOutputs.bookmarkedOpportunityIds
        ? [...existing.discoveryOutputs.bookmarkedOpportunityIds]
        : [],
      profileDirtySinceLastRecommend: hasExistingRecommendations
        ? true
        : existing.discoveryOutputs.profileDirtySinceLastRecommend,
    },
    moduleProgress: {
      ...existing.moduleProgress,
      discoverCompleted:
        options.completeDiscovery || existing.moduleProgress.discoverCompleted,
      onboardingStep: options.onboardingStep,
      lastDiscoveryUpdate: now,
    },
  };

  return bumpProfileVersionAndMarkStale(existing, nextProfile);
}
