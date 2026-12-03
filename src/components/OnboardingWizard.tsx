import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Code2,
  GraduationCap,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import {
  CAREER_STAGE_LABELS,
  PROBLEM_FOCUS_OPTIONS,
  type AcademicYear,
  type CareerStage,
  type SkillProficiency,
  type StudentProfile,
} from "../domain/types.ts";
import {
  applyProfileEditsPreservingCareerState,
  validateStageOnboardingStep,
  type StepValidationErrors,
} from "../domain/onboardingValidation.ts";
import { useCareerOS } from "../context/CareerOSContext.tsx";

const STAGE_SELECT_OPTIONS: {
  stage: CareerStage;
  title: string;
  badge: string;
  icon: typeof BookOpen;
  description: string;
}[] = [
  {
    stage: "class-10",
    title: "After Class 10",
    badge: "Secondary School",
    icon: BookOpen,
    description: "Stream selection (MPC, BiPC, MEC, CEC, Diploma), foundational strengths, and early subject guidance.",
  },
  {
    stage: "class-12",
    title: "Intermediate / Class 12",
    badge: "Junior College",
    icon: GraduationCap,
    description: "Entrance exams (JEE, NEET, CUET, CETs), college shortlisting, and undergraduate admissions roadmap.",
  },
  {
    stage: "undergraduate",
    title: "Undergraduate",
    badge: "College / University",
    icon: Code2,
    description: "Engineering & computing degree, DSA preparation, practical projects, hackathons, and placement readiness.",
  },
  {
    stage: "post-graduate",
    title: "After Graduation",
    badge: "Degree Complete",
    icon: Briefcase,
    description: "Full-time job search, ATS resume audits, technical interview drills, and competitive/higher exams (GATE/CAT).",
  },
  {
    stage: "working-professional",
    title: "Working Professionals",
    badge: "Employed / Industry",
    icon: TrendingUp,
    description: "Career switches, closing senior skill deltas, distributed system architecture, and promotion roadmaps.",
  },
];

function ensureStageDataDefaults(base: StudentProfile, selected: CareerStage): StudentProfile {
  const nextStageData = { ...base.stageData };

  if (selected === "class-10" && !nextStageData.class10) {
    nextStageData.class10 = {
      educationStatus: "Class 10 Student",
      board: "CBSE",
      favoriteSchoolSubjects: [],
      preferredStream: "MPC",
      careerInterests: [],
      locationPreference: "Metro",
      languagePreference: "English",
    };
  } else if (selected === "class-12" && !nextStageData.class12) {
    nextStageData.class12 = {
      stream: "MPC",
      board: "CBSE",
      completionYear: 2026,
      entranceExamInterests: [],
      preferredUgCourses: [],
      targetColleges: [],
      locationPreference: "Metro",
      careerInterests: [],
    };
  } else if (selected === "undergraduate" && !nextStageData.undergraduate) {
    nextStageData.undergraduate = {
      degree: base.identity.degreeProgram || "BTech",
      branch: base.identity.branch || "Computer Science & Engineering (CSE)",
      institution: "",
      currentYear: base.identity.academicYear || "1st-year",
      graduationYear: new Date().getFullYear() + 4,
      technicalSkills: [],
      nonTechnicalSkills: [],
      careerGoals: [],
      preferredLanguages: [],
    };
  } else if (selected === "post-graduate" && !nextStageData.postGraduate) {
    nextStageData.postGraduate = {
      completedDegree: "BTech",
      specialization: "Computer Science",
      graduationYear: 2024,
      existingSkills: [],
      completedProjectsSummary: "",
      workExperienceMonths: 0,
      primaryGoal: "entry-level-job",
      targetRoles: [],
    };
  } else if (selected === "working-professional" && !nextStageData.workingProfessional) {
    nextStageData.workingProfessional = {
      currentRole: "",
      currentIndustry: "IT Services",
      yearsOfExperience: 2,
      currentSkills: [],
      targetRole: "",
      targetIndustry: "Product Tech",
      transitionGoal: "switch-role",
      upskillingInterests: [],
    };
  }

  return {
    ...base,
    careerStage: selected,
    stageData: nextStageData,
  };
}

export function OnboardingWizard() {
  const { profile, saveProfile, closeProfileEditor } = useCareerOS();

  const isEditing = profile.moduleProgress.discoverCompleted;
  const initialStage = profile.careerStage || "undergraduate";

  // Step 0 = Stage Selection screen; Step 1, 2, 3 = Stage-specific questions
  const [stage, setStage] = useState<CareerStage>(initialStage);
  const [step, setStep] = useState<number>(isEditing ? 1 : 0);
  const [draft, setDraft] = useState<StudentProfile>(() =>
    ensureStageDataDefaults(JSON.parse(JSON.stringify(profile)), initialStage)
  );
  const [errors, setErrors] = useState<StepValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setErrors({});
    setSaveError(null);
  }, [step, stage]);

  function handleSelectStage(selected: CareerStage) {
    setStage(selected);
    setDraft((prev) => ensureStageDataDefaults(prev, selected));
    setStep(1);
  }

  function handleSkillChange(skillId: string, prof: SkillProficiency) {
    setDraft((prev) => ({
      ...prev,
      currentSkills: prev.currentSkills.map((s) =>
        s.skillId === skillId ? { ...s, proficiency: prof } : s
      ),
    }));
  }

  async function handleNext() {
    if (saving) return;

    const validationErrors = validateStageOnboardingStep(stage, step, draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    if (step < 3) {
      setStep(step + 1);
    } else {
      await handleComplete();
    }
  }

  async function handleComplete() {
    if (saving) return;

    const validationErrors = validateStageOnboardingStep(stage, 3, draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      // Sync identity degree & branch based on stage
      const updatedIdentity = { ...draft.identity };
      const updatedTraits = { ...draft.discoveryTraits };

      if (stage === "class-10") {
        const stream = draft.stageData.class10?.preferredStream || "MPC";
        updatedIdentity.degreeProgram = `Class 10 (${stream})`;
        updatedIdentity.branch = `${stream} Stream`;
        if (updatedTraits.favoriteSubjects.length === 0) {
          updatedTraits.favoriteSubjects = draft.stageData.class10?.favoriteSchoolSubjects?.length
            ? [...draft.stageData.class10.favoriteSchoolSubjects]
            : [stream];
        }
        if (updatedTraits.naturalActivities.length === 0) {
          updatedTraits.naturalActivities = draft.stageData.class10?.careerInterests?.length
            ? [...draft.stageData.class10.careerInterests]
            : ["Exploring foundational stream subjects"];
        }
        if (updatedTraits.problemFocus.length === 0) {
          updatedTraits.problemFocus = draft.stageData.class10?.careerInterests?.length
            ? [...draft.stageData.class10.careerInterests]
            : ["Academic Foundation & Stream Planning"];
        }
      } else if (stage === "class-12") {
        const stream = draft.stageData.class12?.stream || "MPC";
        const board = draft.stageData.class12?.board || "CBSE";
        updatedIdentity.degreeProgram = "Intermediate / Class 12";
        updatedIdentity.branch = `${stream} (${board})`;
        if (updatedTraits.favoriteSubjects.length === 0) {
          updatedTraits.favoriteSubjects = [stream];
        }
        if (updatedTraits.naturalActivities.length === 0) {
          updatedTraits.naturalActivities = draft.stageData.class12?.entranceExamInterests?.length
            ? [...draft.stageData.class12.entranceExamInterests]
            : ["Entrance exam preparation"];
        }
        if (updatedTraits.problemFocus.length === 0) {
          updatedTraits.problemFocus = draft.stageData.class12?.careerInterests?.length
            ? [...draft.stageData.class12.careerInterests]
            : ["University Admissions & Degree Selection"];
        }
      } else if (stage === "undergraduate") {
        updatedIdentity.degreeProgram = draft.stageData.undergraduate?.degree || draft.identity.degreeProgram || "BTech";
        updatedIdentity.branch = draft.stageData.undergraduate?.branch || draft.identity.branch || "Computer Science";
        if (updatedTraits.favoriteSubjects.length === 0) {
          const activeSkills = draft.currentSkills
            .filter((s) => s.proficiency !== "none")
            .map((s) => s.name);
          updatedTraits.favoriteSubjects =
            activeSkills.length > 0 ? activeSkills.slice(0, 3) : [updatedIdentity.branch];
        }
        if (updatedTraits.naturalActivities.length === 0) {
          updatedTraits.naturalActivities = [...updatedTraits.problemFocus];
        }
      } else if (stage === "post-graduate") {
        updatedIdentity.degreeProgram = `${draft.stageData.postGraduate?.completedDegree || "BTech"} Graduate`;
        updatedIdentity.branch = draft.stageData.postGraduate?.specialization || "Engineering";
        if (updatedTraits.favoriteSubjects.length === 0) {
          updatedTraits.favoriteSubjects = draft.stageData.postGraduate?.existingSkills?.length
            ? [...draft.stageData.postGraduate.existingSkills.slice(0, 3)]
            : [updatedIdentity.branch];
        }
        if (updatedTraits.naturalActivities.length === 0) {
          updatedTraits.naturalActivities = draft.stageData.postGraduate?.targetRoles?.length
            ? [...draft.stageData.postGraduate.targetRoles]
            : ["Job readiness & portfolio projects"];
        }
        if (updatedTraits.problemFocus.length === 0) {
          updatedTraits.problemFocus = draft.stageData.postGraduate?.targetRoles?.length
            ? [...draft.stageData.postGraduate.targetRoles]
            : ["Graduate Career Launch"];
        }
      } else if (stage === "working-professional") {
        updatedIdentity.degreeProgram = "Working Professional";
        updatedIdentity.branch = `${draft.stageData.workingProfessional?.currentRole || "Engineer"} (${draft.stageData.workingProfessional?.currentIndustry || "Tech"})`;
        if (updatedTraits.favoriteSubjects.length === 0) {
          updatedTraits.favoriteSubjects = draft.stageData.workingProfessional?.currentSkills?.length
            ? [...draft.stageData.workingProfessional.currentSkills.slice(0, 3)]
            : [draft.stageData.workingProfessional?.currentIndustry || "Technology"];
        }
        if (updatedTraits.naturalActivities.length === 0) {
          updatedTraits.naturalActivities = draft.stageData.workingProfessional?.upskillingInterests?.length
            ? [...draft.stageData.workingProfessional.upskillingInterests]
            : ["System Architecture & Career Growth"];
        }
        if (updatedTraits.problemFocus.length === 0) {
          updatedTraits.problemFocus = draft.stageData.workingProfessional?.upskillingInterests?.length
            ? [...draft.stageData.workingProfessional.upskillingInterests]
            : ["Role Transition & Skill Delta"];
        }
      }

      const completed = applyProfileEditsPreservingCareerState(
        profile,
        {
          identity: updatedIdentity,
          discoveryTraits: updatedTraits,
          currentSkills: draft.currentSkills,
          careerStage: stage,
          stageData: draft.stageData,
        },
        {
          completeDiscovery: true,
          onboardingStep: 3,
        }
      );

      await saveProfile(completed);
      closeProfileEditor();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[#3B82F6]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Utkarsh CareerOS · Stage-Aware Profile Onboarding</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {step === 0 ? "Select Your Current Career Stage" : `${CAREER_STAGE_LABELS[stage]} Onboarding`}
            </h2>
          </div>

          {isEditing && (
            <button
              type="button"
              onClick={closeProfileEditor}
              aria-label="Close editor"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {saveError && (
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
            {saveError}
          </div>
        )}

        {/* STEP 0: Five-Stage Selection Screen */}
        {step === 0 && (
          <div className="space-y-5">
            <p className="text-sm text-slate-400">
              CareerOS adapts its roadmaps, readiness scoring, and recommendations to where you are right now. Choose your current stage:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {STAGE_SELECT_OPTIONS.map((item) => {
                const Icon = item.icon;
                const isSelected = stage === item.stage;
                return (
                  <button
                    key={item.stage}
                    type="button"
                    onClick={() => handleSelectStage(item.stage)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? "border-[#3B82F6] bg-[#3B82F6]/10 shadow-lg ring-1 ring-[#3B82F6]"
                        : "border-slate-800 bg-[#0B1221] hover:border-slate-700 hover:bg-slate-900/60"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center text-[#3B82F6]">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          {item.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white pt-1">{item.title}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                    </div>

                    <div className="flex items-center text-xs font-semibold text-[#3B82F6] pt-1">
                      <span>Select this stage</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 1: Stage Identity & Education Context */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/80 pb-2">
              <span>Step 1 of 3 · Education Context</span>
              <button
                type="button"
                onClick={() => setStep(0)}
                className="text-[#3B82F6] hover:underline cursor-pointer"
              >
                Change Stage ({CAREER_STAGE_LABELS[stage]})
              </button>
            </div>

            {/* Common field: Full Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Full Name</label>
              <input
                type="text"
                value={draft.identity.fullName}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, fullName: e.target.value },
                  }))
                }
                placeholder="e.g. Aarav Sharma"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
              {errors.fullName && <p className="text-xs text-rose-400">{errors.fullName}</p>}
            </div>

            {/* Class 10 Fields */}
            {stage === "class-10" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Current Status</label>
                    <select
                      value={draft.stageData.class10?.educationStatus || "Class 10 Student"}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            class10: {
                              ...(prev.stageData.class10 || {
                                favoriteSchoolSubjects: ["Mathematics", "Science"],
                                preferredStream: "MPC",
                                careerInterests: ["Technology"],
                                locationPreference: "Metro",
                                languagePreference: "English",
                                board: "CBSE",
                              }),
                              educationStatus: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    >
                      <option value="Class 10 Student">Currently in Class 10</option>
                      <option value="Completed Class 10 / Awaiting Results">Completed Class 10 / Awaiting Results</option>
                      <option value="Class 10 Passed">Class 10 Passed</option>
                    </select>
                    {errors.educationStatus && <p className="text-xs text-rose-400">{errors.educationStatus}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">School Board</label>
                    <select
                      value={draft.stageData.class10?.board || "CBSE"}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            class10: {
                              ...(prev.stageData.class10 || {
                                favoriteSchoolSubjects: ["Mathematics", "Science"],
                                preferredStream: "MPC",
                                careerInterests: ["Technology"],
                                locationPreference: "Metro",
                                languagePreference: "English",
                                educationStatus: "Class 10 Student",
                              }),
                              board: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    >
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="State Board">State Board</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Preferred 10+2 Stream / Diploma</label>
                  <select
                    value={draft.stageData.class10?.preferredStream || "MPC"}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        stageData: {
                          ...prev.stageData,
                          class10: {
                            ...(prev.stageData.class10 || {
                              educationStatus: "Class 10 Student",
                              board: "CBSE",
                              favoriteSchoolSubjects: ["Mathematics", "Science"],
                              careerInterests: ["Technology"],
                              locationPreference: "Metro",
                              languagePreference: "English",
                            }),
                            preferredStream: e.target.value as any,
                          },
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                  >
                    <option value="MPC">MPC (Mathematics, Physics, Chemistry) — Engineering & Science</option>
                    <option value="BiPC">BiPC (Biology, Physics, Chemistry) — Medicine & Healthcare</option>
                    <option value="MEC">MEC (Maths, Economics, Commerce) — Business & Finance</option>
                    <option value="CEC">CEC (Commerce, Economics, Civics) — Corporate & Management</option>
                    <option value="HEC">HEC (History, Economics, Civics) — Humanities & Law</option>
                    <option value="Diploma">Polytechnic 3-Year Technical Diploma</option>
                    <option value="ITI">ITI Vocational Trade</option>
                    <option value="Undecided">Undecided / Exploring Options</option>
                  </select>
                  {errors.preferredStream && <p className="text-xs text-rose-400">{errors.preferredStream}</p>}
                </div>
              </div>
            )}

            {/* Class 12 Fields */}
            {stage === "class-12" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Intermediate Stream</label>
                    <select
                      value={draft.stageData.class12?.stream || "MPC"}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            class12: {
                              ...(prev.stageData.class12 || {
                                board: "CBSE",
                                completionYear: 2026,
                                entranceExamInterests: ["JEE Main"],
                                preferredUgCourses: ["B.Tech / B.E."],
                                targetColleges: [],
                                locationPreference: "Metro",
                                careerInterests: ["Software"],
                              }),
                              stream: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    >
                      <option value="MPC">MPC (Maths, Physics, Chemistry)</option>
                      <option value="BiPC">BiPC (Biology, Physics, Chemistry)</option>
                      <option value="MEC">MEC (Maths, Economics, Commerce)</option>
                      <option value="CEC">CEC (Commerce, Economics, Civics)</option>
                      <option value="Science / CBSE">CBSE / ISC Science</option>
                      <option value="Commerce">Commerce with Mathematics</option>
                      <option value="Arts / Humanities">Arts / Humanities</option>
                    </select>
                    {errors.stream && <p className="text-xs text-rose-400">{errors.stream}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Board & Completion Year</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft.stageData.class12?.board ?? "CBSE"}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            stageData: {
                              ...prev.stageData,
                              class12: {
                                ...(prev.stageData.class12 || {
                                  stream: "MPC",
                                  completionYear: 2026,
                                  entranceExamInterests: ["JEE Main"],
                                  preferredUgCourses: ["B.Tech / B.E."],
                                  targetColleges: [],
                                  locationPreference: "Metro",
                                  careerInterests: ["Software"],
                                }),
                                board: e.target.value,
                              },
                            },
                          }))
                        }
                        placeholder="Board (e.g. CBSE)"
                        className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                      />
                      <input
                        type="number"
                        value={draft.stageData.class12?.completionYear ?? 2026}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            stageData: {
                              ...prev.stageData,
                              class12: {
                                ...(prev.stageData.class12 || {
                                  stream: "MPC",
                                  board: "CBSE",
                                  entranceExamInterests: ["JEE Main"],
                                  preferredUgCourses: ["B.Tech / B.E."],
                                  targetColleges: [],
                                  locationPreference: "Metro",
                                  careerInterests: ["Software"],
                                }),
                                completionYear: Number(e.target.value) || 2026,
                              },
                            },
                          }))
                        }
                        className="w-24 min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                      />
                    </div>
                    {errors.board && <p className="text-xs text-rose-400">{errors.board}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Undergraduate Fields */}
            {stage === "undergraduate" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Degree Program</label>
                    <input
                      type="text"
                      value={draft.stageData.undergraduate?.degree ?? draft.identity.degreeProgram}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, degreeProgram: e.target.value },
                          stageData: {
                            ...prev.stageData,
                            undergraduate: {
                              ...(prev.stageData.undergraduate || {
                                branch: "Computer Science",
                                institution: "",
                                currentYear: "1st-year",
                                graduationYear: 2028,
                                technicalSkills: [],
                                nonTechnicalSkills: [],
                                careerGoals: [],
                                preferredLanguages: [],
                              }),
                              degree: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. BTech"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                    {errors.degree && <p className="text-xs text-rose-400">{errors.degree}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Branch / Major</label>
                    <input
                      type="text"
                      value={draft.stageData.undergraduate?.branch ?? draft.identity.branch}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, branch: e.target.value },
                          stageData: {
                            ...prev.stageData,
                            undergraduate: {
                              ...(prev.stageData.undergraduate || {
                                degree: "BTech",
                                institution: "",
                                currentYear: "1st-year",
                                graduationYear: 2028,
                                technicalSkills: [],
                                nonTechnicalSkills: [],
                                careerGoals: [],
                                preferredLanguages: [],
                              }),
                              branch: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. Computer Science & Engineering"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                    {errors.branch && <p className="text-xs text-rose-400">{errors.branch}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Institution / College</label>
                    <input
                      type="text"
                      value={draft.stageData.undergraduate?.institution || ""}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            undergraduate: {
                              ...(prev.stageData.undergraduate || {
                                degree: "BTech",
                                branch: "Computer Science",
                                currentYear: "1st-year",
                                graduationYear: 2028,
                                technicalSkills: [],
                                nonTechnicalSkills: [],
                                careerGoals: [],
                                preferredLanguages: [],
                              }),
                              institution: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. National Institute of Technology"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Current Academic Year</label>
                    <select
                      value={draft.identity.academicYear}
                      onChange={(e) => {
                        const nextYear = e.target.value as AcademicYear;
                        setDraft((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, academicYear: nextYear },
                          stageData: {
                            ...prev.stageData,
                            undergraduate: prev.stageData.undergraduate
                              ? { ...prev.stageData.undergraduate, currentYear: nextYear }
                              : undefined,
                          },
                        }));
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    >
                      <option value="1st-year">1st Year (Freshman)</option>
                      <option value="2nd-year">2nd Year (Sophomore)</option>
                      <option value="3rd-year">3rd Year (Junior)</option>
                      <option value="4th-year">4th Year (Senior)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Post-Graduate Fields */}
            {stage === "post-graduate" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Completed Degree</label>
                    <input
                      type="text"
                      value={draft.stageData.postGraduate?.completedDegree ?? "BTech"}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            postGraduate: {
                              ...(prev.stageData.postGraduate || {
                                specialization: "Computer Science",
                                graduationYear: 2024,
                                existingSkills: ["Python", "React"],
                                completedProjectsSummary: "",
                                workExperienceMonths: 0,
                                primaryGoal: "entry-level-job",
                                targetRoles: ["Full-Stack Developer"],
                              }),
                              completedDegree: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. BTech CSE / BCA"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                    {errors.completedDegree && <p className="text-xs text-rose-400">{errors.completedDegree}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Specialization</label>
                    <input
                      type="text"
                      value={draft.stageData.postGraduate?.specialization ?? "Computer Science"}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            postGraduate: {
                              ...(prev.stageData.postGraduate || {
                                completedDegree: "BTech",
                                graduationYear: 2024,
                                existingSkills: ["Python", "React"],
                                completedProjectsSummary: "",
                                workExperienceMonths: 0,
                                primaryGoal: "entry-level-job",
                                targetRoles: ["Full-Stack Developer"],
                              }),
                              specialization: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. Information Technology"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                    {errors.specialization && <p className="text-xs text-rose-400">{errors.specialization}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Graduation Year</label>
                    <input
                      type="number"
                      value={draft.stageData.postGraduate?.graduationYear || 2024}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            postGraduate: {
                              ...(prev.stageData.postGraduate || {
                                completedDegree: "BTech",
                                specialization: "CSE",
                                existingSkills: [],
                                completedProjectsSummary: "",
                                workExperienceMonths: 0,
                                primaryGoal: "entry-level-job",
                                targetRoles: [],
                              }),
                              graduationYear: Number(e.target.value) || 2024,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Work Experience (Months)</label>
                    <input
                      type="number"
                      value={draft.stageData.postGraduate?.workExperienceMonths || 0}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            postGraduate: {
                              ...(prev.stageData.postGraduate || {
                                completedDegree: "BTech",
                                specialization: "CSE",
                                graduationYear: 2024,
                                existingSkills: [],
                                completedProjectsSummary: "",
                                primaryGoal: "entry-level-job",
                                targetRoles: [],
                              }),
                              workExperienceMonths: Number(e.target.value) || 0,
                            },
                          },
                        }))
                      }
                      placeholder="0 for freshers"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Working Professional Fields */}
            {stage === "working-professional" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Current Role / Job Title</label>
                    <input
                      type="text"
                      value={draft.stageData.workingProfessional?.currentRole || ""}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            workingProfessional: {
                              ...(prev.stageData.workingProfessional || {
                                currentIndustry: "IT Services",
                                yearsOfExperience: 2,
                                currentSkills: ["JavaScript", "SQL"],
                                targetRole: "Full-Stack Engineer",
                                targetIndustry: "Product Tech",
                                transitionGoal: "switch-role",
                                upskillingInterests: ["System Design"],
                              }),
                              currentRole: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. QA Automation Engineer"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                    {errors.currentRole && <p className="text-xs text-rose-400">{errors.currentRole}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">Current Industry</label>
                    <input
                      type="text"
                      value={draft.stageData.workingProfessional?.currentIndustry ?? "IT Services"}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          stageData: {
                            ...prev.stageData,
                            workingProfessional: {
                              ...(prev.stageData.workingProfessional || {
                                currentRole: "Software Engineer",
                                yearsOfExperience: 2,
                                currentSkills: [],
                                targetRole: "",
                                targetIndustry: "Tech",
                                transitionGoal: "switch-role",
                                upskillingInterests: [],
                              }),
                              currentIndustry: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder="e.g. IT Services, FinTech, Consulting"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                    />
                    {errors.currentIndustry && <p className="text-xs text-rose-400">{errors.currentIndustry}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Total Years of Experience</label>
                  <input
                    type="number"
                    value={draft.stageData.workingProfessional?.yearsOfExperience || 2}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        stageData: {
                          ...prev.stageData,
                          workingProfessional: {
                            ...(prev.stageData.workingProfessional || {
                              currentRole: "Engineer",
                              currentIndustry: "Tech",
                              currentSkills: [],
                              targetRole: "",
                              targetIndustry: "Tech",
                              transitionGoal: "switch-role",
                              upskillingInterests: [],
                            }),
                            yearsOfExperience: Number(e.target.value) || 1,
                          },
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Stage-Specific Skills & Interests */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/80 pb-2">
              <span>Step 2 of 3 · Stage Skills & Subjects</span>
              <span>{CAREER_STAGE_LABELS[stage]}</span>
            </div>

            {stage === "class-10" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-300">Favourite School Subjects</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      "Mathematics",
                      "Physics / Physical Science",
                      "Chemistry",
                      "Biology / Life Sciences",
                      "Computer Science / Coding",
                      "Social Studies / Civics",
                      "English & Literature",
                      "Economics & Business Basics",
                      "Drawing & Visual Arts",
                    ].map((sub) => {
                      const selected = draft.stageData.class10?.favoriteSchoolSubjects?.includes(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            const cur = draft.stageData.class10?.favoriteSchoolSubjects || [];
                            const next = cur.includes(sub) ? cur.filter((s) => s !== sub) : [...cur, sub];
                            setDraft((prev) => ({
                              ...prev,
                              discoveryTraits: { ...prev.discoveryTraits, favoriteSubjects: next },
                              stageData: {
                                ...prev.stageData,
                                class10: {
                                  ...(prev.stageData.class10 || {
                                    educationStatus: "Class 10 Student",
                                    board: "CBSE",
                                    preferredStream: "MPC",
                                    careerInterests: ["Technology"],
                                    locationPreference: "Metro",
                                    languagePreference: "English",
                                  }),
                                  favoriteSchoolSubjects: next,
                                },
                              },
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white"
                              : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                  {errors.favoriteSchoolSubjects && <p className="text-xs text-rose-400">{errors.favoriteSchoolSubjects}</p>}
                </div>
              </div>
            )}

            {stage === "class-12" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-300">Target Entrance Examinations</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      "JEE Main",
                      "JEE Advanced",
                      "NEET UG",
                      "CUET UG",
                      "State CET (EAPCET / MHT-CET)",
                      "BITSAT",
                      "CLAT (Law)",
                      "NATA (Architecture)",
                      "NDA (Defence)",
                    ].map((ex) => {
                      const selected = draft.stageData.class12?.entranceExamInterests?.includes(ex);
                      return (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => {
                            const cur = draft.stageData.class12?.entranceExamInterests || [];
                            const next = cur.includes(ex) ? cur.filter((e) => e !== ex) : [...cur, ex];
                            setDraft((prev) => ({
                              ...prev,
                              stageData: {
                                ...prev.stageData,
                                class12: {
                                  ...(prev.stageData.class12 || {
                                    stream: "MPC",
                                    board: "CBSE",
                                    completionYear: 2026,
                                    preferredUgCourses: ["B.Tech / B.E."],
                                    targetColleges: [],
                                    locationPreference: "Metro",
                                    careerInterests: ["Technology"],
                                  }),
                                  entranceExamInterests: next,
                                },
                              },
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white"
                              : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {ex}
                        </button>
                      );
                    })}
                  </div>
                  {errors.entranceExamInterests && <p className="text-xs text-rose-400">{errors.entranceExamInterests}</p>}
                </div>

                <div className="space-y-2 pt-2">
                  <label className="text-xs font-medium text-slate-300">Preferred Undergraduate Degree Program</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      "B.Tech / B.E. (Engineering)",
                      "MBBS / BDS (Medical)",
                      "B.Sc Computing / Data",
                      "B.Com / BBA (Business)",
                      "Integrated Law (BA LLB)",
                      "B.Des / Architecture",
                    ].map((ug) => {
                      const selected = draft.stageData.class12?.preferredUgCourses?.includes(ug);
                      return (
                        <button
                          key={ug}
                          type="button"
                          onClick={() => {
                            const cur = draft.stageData.class12?.preferredUgCourses || [];
                            const next = cur.includes(ug) ? cur.filter((u) => u !== ug) : [...cur, ug];
                            setDraft((prev) => ({
                              ...prev,
                              stageData: {
                                ...prev.stageData,
                                class12: {
                                  ...(prev.stageData.class12 || {
                                    stream: "MPC",
                                    board: "CBSE",
                                    completionYear: 2026,
                                    entranceExamInterests: [],
                                    targetColleges: [],
                                    locationPreference: "Metro",
                                    careerInterests: [],
                                  }),
                                  preferredUgCourses: next,
                                },
                              },
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white"
                              : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {ug}
                        </button>
                      );
                    })}
                  </div>
                  {errors.preferredUgCourses && <p className="text-xs text-rose-400">{errors.preferredUgCourses}</p>}
                </div>
              </div>
            )}

            {stage === "undergraduate" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-300">Technical Baseline Comfort</label>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {draft.currentSkills.slice(0, 6).map((skill) => (
                      <div
                        key={skill.skillId}
                        className="p-3 rounded-xl border border-slate-800 bg-[#0B1221] flex items-center justify-between gap-3"
                      >
                        <span className="text-xs font-medium text-white">{skill.name}</span>
                        <div className="flex gap-1">
                          {(["none", "beginner", "intermediate"] as SkillProficiency[]).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => handleSkillChange(skill.skillId, lvl)}
                              className={`px-2.5 py-1 rounded text-[11px] font-mono capitalize transition-colors cursor-pointer ${
                                skill.proficiency === lvl
                                  ? "bg-[#3B82F6] text-white"
                                  : "bg-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {errors.currentSkills && <p className="text-xs text-rose-400">{errors.currentSkills}</p>}
                </div>
              </div>
            )}

            {stage === "post-graduate" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-300">Existing Technical Skills</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      "JavaScript / TypeScript",
                      "Python",
                      "Java",
                      "React / Frontend",
                      "Node.js / Express",
                      "SQL & Relational DBs",
                      "Docker & Cloud",
                      "Git & GitHub",
                      "REST APIs",
                    ].map((sk) => {
                      const selected = draft.stageData.postGraduate?.existingSkills?.includes(sk);
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => {
                            const cur = draft.stageData.postGraduate?.existingSkills || [];
                            const next = cur.includes(sk) ? cur.filter((s) => s !== sk) : [...cur, sk];
                            setDraft((prev) => ({
                              ...prev,
                              stageData: {
                                ...prev.stageData,
                                postGraduate: {
                                  ...(prev.stageData.postGraduate || {
                                    completedDegree: "BTech",
                                    specialization: "CSE",
                                    graduationYear: 2024,
                                    completedProjectsSummary: "",
                                    workExperienceMonths: 0,
                                    primaryGoal: "entry-level-job",
                                    targetRoles: [],
                                  }),
                                  existingSkills: next,
                                },
                              },
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white"
                              : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {sk}
                        </button>
                      );
                    })}
                  </div>
                  {errors.existingSkills && <p className="text-xs text-rose-400">{errors.existingSkills}</p>}
                </div>
              </div>
            )}

            {stage === "working-professional" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-300">Current Technical &amp; Domain Skills</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      "JavaScript / TypeScript",
                      "Python",
                      "Java / Spring Boot",
                      "SQL & Databases",
                      "Cloud (AWS / GCP / Azure)",
                      "Product & Project Management",
                      "Data Analysis & BI",
                      "UI/UX & Systems Design",
                      "DevOps & CI/CD",
                    ].map((sk) => {
                      const selected = draft.stageData.workingProfessional?.currentSkills?.includes(sk);
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => {
                            const cur = draft.stageData.workingProfessional?.currentSkills || [];
                            const next = cur.includes(sk) ? cur.filter((s) => s !== sk) : [...cur, sk];
                            setDraft((prev) => ({
                              ...prev,
                              stageData: {
                                ...prev.stageData,
                                workingProfessional: {
                                  ...(prev.stageData.workingProfessional || {
                                    currentRole: "Engineer",
                                    currentIndustry: "IT Services",
                                    yearsOfExperience: 2,
                                    targetRole: "",
                                    targetIndustry: "Tech",
                                    transitionGoal: "switch-role",
                                    upskillingInterests: [],
                                  }),
                                  currentSkills: next,
                                },
                              },
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#176B50]/20 border-[#176B50] text-white"
                              : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {sk}
                        </button>
                      );
                    })}
                  </div>
                  {errors.currentSkills && <p className="text-xs text-rose-400">{errors.currentSkills}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Target Role or Career Goal</label>
                  <input
                    type="text"
                    value={draft.stageData.workingProfessional?.targetRole || ""}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        stageData: {
                          ...prev.stageData,
                          workingProfessional: {
                            ...(prev.stageData.workingProfessional || {
                              currentRole: "Engineer",
                              currentIndustry: "Tech",
                              yearsOfExperience: 2,
                              currentSkills: ["TypeScript"],
                              targetIndustry: "Tech",
                              transitionGoal: "switch-role",
                              upskillingInterests: ["System Design"],
                            }),
                            targetRole: e.target.value,
                          },
                        },
                      }))
                    }
                    placeholder="e.g. Senior Full-Stack Engineer / Cloud Architect"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
                  />
                  {errors.targetRole && <p className="text-xs text-rose-400">{errors.targetRole}</p>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Goals & Study Budget */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/80 pb-2">
              <span>Step 3 of 3 · Study Budget &amp; Goals</span>
              <span>{CAREER_STAGE_LABELS[stage]}</span>
            </div>

            {/* Stage-specific focus areas required for Step 3 */}
            {stage === "undergraduate" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    Primary Problem Focus &amp; Career Sectors (Select 1 or more)
                  </label>
                  <span className="text-[11px] font-mono text-[#C9A45C]">
                    {draft.discoveryTraits.problemFocus.length} selected
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PROBLEM_FOCUS_OPTIONS.map((focus) => {
                    const selected = draft.discoveryTraits.problemFocus.includes(focus);
                    return (
                      <button
                        key={focus}
                        type="button"
                        onClick={() => {
                          const cur = draft.discoveryTraits.problemFocus;
                          const next = cur.includes(focus)
                            ? cur.filter((f) => f !== focus)
                            : [...cur, focus];
                          setDraft((prev) => ({
                            ...prev,
                            discoveryTraits: {
                              ...prev.discoveryTraits,
                              problemFocus: next,
                            },
                          }));
                        }}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? "bg-[#176B50]/20 border-[#176B50] text-white font-medium"
                            : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {focus}
                      </button>
                    );
                  })}
                </div>
                {errors.problemFocus && <p className="text-xs text-rose-400">{errors.problemFocus}</p>}
              </div>
            )}

            {(stage === "class-10" || stage === "class-12") && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300">
                  Career Interest Areas (Select 1 or more)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    "Engineering & Software",
                    "Medicine & Healthcare",
                    "Civil Services & Governance",
                    "Finance, Banking & Commerce",
                    "Law & Legal Studies",
                    "Design, Architecture & Media",
                    "Scientific Research",
                    "Defence & Armed Forces",
                    "Business & Entrepreneurship",
                  ].map((interest) => {
                    const currentInterests =
                      stage === "class-10"
                        ? draft.stageData.class10?.careerInterests || []
                        : draft.stageData.class12?.careerInterests || [];
                    const selected = currentInterests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? currentInterests.filter((item) => item !== interest)
                            : [...currentInterests, interest];
                          setDraft((prev) => ({
                            ...prev,
                            stageData: {
                              ...prev.stageData,
                              ...(stage === "class-10"
                                ? {
                                    class10: {
                                      ...(prev.stageData.class10 || {
                                        educationStatus: "Class 10 Student",
                                        board: "CBSE",
                                        favoriteSchoolSubjects: [],
                                        preferredStream: "MPC",
                                        locationPreference: "Metro",
                                        languagePreference: "English",
                                      }),
                                      careerInterests: next,
                                    },
                                  }
                                : {
                                    class12: {
                                      ...(prev.stageData.class12 || {
                                        stream: "MPC",
                                        board: "CBSE",
                                        completionYear: 2026,
                                        entranceExamInterests: [],
                                        preferredUgCourses: [],
                                        targetColleges: [],
                                        locationPreference: "Metro",
                                      }),
                                      careerInterests: next,
                                    },
                                  }),
                            },
                          }));
                        }}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? "bg-[#176B50]/20 border-[#176B50] text-white font-medium"
                            : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
                {errors.careerInterests && <p className="text-xs text-rose-400">{errors.careerInterests}</p>}
              </div>
            )}

            {stage === "post-graduate" && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300">
                  Target Roles &amp; Post-Graduation Pathways (Select 1 or more)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    "Full-Stack / Backend Engineer",
                    "Data Scientist / AI Engineer",
                    "UPSC / State PSC / Govt Exams",
                    "GATE / M.Tech / Higher Research",
                    "CAT / MBA & Management",
                    "Banking & Financial Services",
                  ].map((role) => {
                    const cur = draft.stageData.postGraduate?.targetRoles || [];
                    const selected = cur.includes(role);
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => {
                          const next = selected ? cur.filter((r) => r !== role) : [...cur, role];
                          setDraft((prev) => ({
                            ...prev,
                            stageData: {
                              ...prev.stageData,
                              postGraduate: {
                                ...(prev.stageData.postGraduate || {
                                  completedDegree: "BTech",
                                  specialization: "Computer Science",
                                  graduationYear: 2024,
                                  existingSkills: [],
                                  completedProjectsSummary: "",
                                  workExperienceMonths: 0,
                                  primaryGoal: "entry-level-job",
                                }),
                                targetRoles: next,
                              },
                            },
                          }));
                        }}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? "bg-[#176B50]/20 border-[#176B50] text-white font-medium"
                            : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {role}
                      </button>
                    );
                  })}
                </div>
                {errors.targetRoles && <p className="text-xs text-rose-400">{errors.targetRoles}</p>}
              </div>
            )}

            {stage === "working-professional" && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300">
                  High-Impact Upskilling Interests (Select 1 or more)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    "System Design & Distributed Architectures",
                    "Cloud Infrastructure (AWS/GCP/K8s)",
                    "Generative AI & LLM Systems",
                    "Microservices & Performance Tuning",
                    "Team Technical Leadership",
                    "DevOps & CI/CD Pipelines",
                  ].map((int) => {
                    const cur = draft.stageData.workingProfessional?.upskillingInterests || [];
                    const selected = cur.includes(int);
                    return (
                      <button
                        key={int}
                        type="button"
                        onClick={() => {
                          const next = selected ? cur.filter((i) => i !== int) : [...cur, int];
                          setDraft((prev) => ({
                            ...prev,
                            stageData: {
                              ...prev.stageData,
                              workingProfessional: {
                                ...(prev.stageData.workingProfessional || {
                                  currentRole: "Engineer",
                                  currentIndustry: "Tech",
                                  yearsOfExperience: 2,
                                  currentSkills: [],
                                  targetRole: "",
                                  targetIndustry: "Tech",
                                  transitionGoal: "switch-role",
                                }),
                                upskillingInterests: next,
                              },
                            },
                          }));
                        }}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? "bg-[#176B50]/20 border-[#176B50] text-white font-medium"
                            : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {int}
                      </button>
                    );
                  })}
                </div>
                {errors.upskillingInterests && <p className="text-xs text-rose-400">{errors.upskillingInterests}</p>}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">Weekly Preparation Budget (Hours/Week)</label>
                <span className="text-xs font-mono font-bold text-[#C9A45C]">
                  {draft.identity.weeklyHoursAvailable} hrs/wk
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={40}
                value={draft.identity.weeklyHoursAvailable}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, weeklyHoursAvailable: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#176B50] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>2 hrs (Light)</span>
                <span>12 hrs (Balanced)</span>
                <span>40 hrs (Intensive)</span>
              </div>
              {errors.weeklyHoursAvailable && <p className="text-xs text-rose-400">{errors.weeklyHoursAvailable}</p>}
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-medium text-slate-300">Your Primary 12-Month Goal</label>
              <textarea
                rows={3}
                value={draft.discoveryTraits.twelveMonthGoal}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    discoveryTraits: { ...prev.discoveryTraits, twelveMonthGoal: e.target.value },
                  }))
                }
                placeholder="Describe what you want to achieve in the next 12 months..."
                className="w-full p-3 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#176B50]"
              />
              {errors.twelveMonthGoal && <p className="text-xs text-rose-400">{errors.twelveMonthGoal}</p>}
            </div>
          </div>
        )}

        {/* Visible validation summary banner so errors never block navigation silently */}
        {Object.keys(errors).length > 0 && (
          <div
            role="alert"
            className="p-3.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-200 space-y-1"
          >
            <div className="font-semibold text-rose-300">Please fix the following before continuing:</div>
            <ul className="list-disc list-inside space-y-0.5">
              {Object.values(errors).map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setStep(step - 1)}
              className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : step === 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setStep(0)}
              className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change Stage</span>
            </button>
          ) : (
            <div />
          )}

          {step > 0 && (
            <button
              type="button"
              onClick={handleNext}
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#176B50] hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>{step === 3 ? (saving ? "Saving..." : "Complete & Enter Dashboard") : "Next Step"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
