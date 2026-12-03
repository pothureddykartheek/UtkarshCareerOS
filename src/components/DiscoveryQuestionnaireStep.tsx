import type { Dispatch, SetStateAction } from "react";
import {
  BookOpen,
  Briefcase,
  Compass,
  GraduationCap,
  HeartHandshake,
  Layers,
  Sparkles,
  Target,
  ThumbsDown,
  TrendingUp,
} from "lucide-react";
import { CAREER_STAGE_LABELS, type CareerSector, type CareerStage, type StudentProfile } from "../domain/types.ts";

export interface DiscoveryQuestionnaireStepProps {
  stage: CareerStage;
  draft: StudentProfile;
  setDraft: Dispatch<SetStateAction<StudentProfile>>;
}

export function DiscoveryQuestionnaireStep({
  stage,
  draft,
  setDraft,
}: DiscoveryQuestionnaireStepProps) {
  // Helpers to update array fields in discoveryTraits
  function toggleTraitArrayItem(
    field:
      | "favoriteSubjects"
      | "dislikedSubjects"
      | "naturalActivities"
      | "hobbiesAndActivities"
      | "selfStrengths"
      | "workingEnvironments"
      | "careerPriorities",
    item: string
  ) {
    setDraft((prev) => {
      const cur = (prev.discoveryTraits[field] as string[] | undefined) || [];
      const next = cur.includes(item) ? cur.filter((i) => i !== item) : [...cur, item];
      return {
        ...prev,
        discoveryTraits: {
          ...prev.discoveryTraits,
          [field]: next,
          // Sync naturalActivities with hobbiesAndActivities for backward compatibility
          ...(field === "naturalActivities" ? { hobbiesAndActivities: next } : {}),
          ...(field === "hobbiesAndActivities" ? { naturalActivities: next } : {}),
        },
      };
    });
  }

  function toggleSectorAffinity(sectorId: CareerSector) {
    setDraft((prev) => {
      const cur = prev.discoveryTraits.sectorAffinities || [];
      const next = cur.includes(sectorId)
        ? cur.filter((s: CareerSector) => s !== sectorId)
        : [...cur, sectorId];
      return {
        ...prev,
        discoveryTraits: {
          ...prev.discoveryTraits,
          sectorAffinities: next,
        },
      };
    });
  }

  return (
    <div className="space-y-6 max-h-[64vh] overflow-y-auto pr-1.5">
      <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/80 pb-2">
        <span className="font-semibold text-[#8B5CF6] flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span>Interest-Based Career Discovery Questionnaire</span>
        </span>
        <span>{CAREER_STAGE_LABELS[stage]}</span>
      </div>

      {/* SECTION 1: Stage-Adapted Primary Focus & Subjects */}
      {stage === "class-10" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Favourite School Subjects</span>
            </label>
            <span className="text-[10px] text-slate-400">Select all that apply</span>
          </div>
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
                      ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                      : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {stage === "class-12" && (
        <section className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Target Entrance Examinations &amp; Career Pathways</span>
              </label>
              <span className="text-[10px] text-slate-400">Select target exams</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                "JEE Main & Advanced (Engineering)",
                "NEET UG (Medical / Healthcare)",
                "CUET UG (Central Universities)",
                "CLAT (Law & Legal)",
                "NDA (Defence Armed Forces)",
                "State CETs (EAPCET / MHT-CET)",
                "NATA (Architecture)",
                "CA Foundation (Finance)",
                "UPSC Civil Services Foundation",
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
                        discoveryTraits: {
                          ...prev.discoveryTraits,
                          favoriteSubjects:
                            prev.discoveryTraits.favoriteSubjects.length > 0
                              ? prev.discoveryTraits.favoriteSubjects
                              : [draft.stageData.class12?.stream || "Science & Technology"],
                        },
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
                        ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                        : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {ex}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span>Preferred Undergraduate Course / Degree</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                "B.Tech / B.E. (Engineering)",
                "MBBS / BDS (Medical)",
                "B.Sc Computing / Data",
                "B.Com / BBA (Finance/Biz)",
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
                        ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                        : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {ug}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {stage === "undergraduate" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Academic &amp; Technical Disciplines You Most Enjoy</span>
            </label>
            <span className="text-[10px] text-slate-400">Select all that apply</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              "Algorithms & Data Structures",
              "Artificial Intelligence & ML",
              "Cloud & Backend Systems",
              "Robotics & Embedded Hardware",
              "Clean Energy & Power Grids",
              "Financial Modeling & Markets",
              "UI/UX & Product Design",
              "Public Policy & Economics",
              "Biotechnology & Genetics",
              "Constitutional & Tech Law",
              "Cybersecurity & Networks",
              "Academic Scientific Research",
            ].map((area) => {
              const selected = draft.discoveryTraits.favoriteSubjects?.includes(area);
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => toggleTraitArrayItem("favoriteSubjects", area)}
                  className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                      : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {area}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {stage === "post-graduate" && (
        <section className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Primary Career Pursuit (After Graduation)</span>
              </label>
              <span className="text-[10px] text-slate-400">Select current focus</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                "Corporate Full-Time Jobs (Tech, Finance, Consulting)",
                "Civil Services (UPSC CSE, State PSC Group 1)",
                "Public Sector & Central Banking (RBI, SBI, PSUs)",
                "Higher Studies / Research (GATE, CAT, MS, PhD)",
                "Startup Founding & Venture Building",
                "Defence Commissioned Officer (CDS, AFCAT)",
              ].map((focus) => {
                const selected = draft.stageData.postGraduate?.targetRoles?.includes(focus);
                return (
                  <button
                    key={focus}
                    type="button"
                    onClick={() => {
                      const cur = draft.stageData.postGraduate?.targetRoles || [];
                      const next = cur.includes(focus) ? cur.filter((f) => f !== focus) : [...cur, focus];
                      setDraft((prev) => ({
                        ...prev,
                        discoveryTraits: {
                          ...prev.discoveryTraits,
                          favoriteSubjects:
                            prev.discoveryTraits.favoriteSubjects.length > 0
                              ? prev.discoveryTraits.favoriteSubjects
                              : [focus],
                        },
                        stageData: {
                          ...prev.stageData,
                          postGraduate: {
                            ...(prev.stageData.postGraduate || {
                              completedDegree: "BTech",
                              specialization: "Engineering",
                              graduationYear: 2024,
                              completedProjectsSummary: "",
                              workExperienceMonths: 0,
                              primaryGoal: "entry-level-job",
                              existingSkills: ["Problem Solving"],
                            }),
                            targetRoles: next,
                          },
                        },
                      }));
                    }}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                        : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {focus}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span>Demonstrated Domain Competencies</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                "Software Engineering & Web APIs",
                "Data Analytics & Machine Learning",
                "Quantitative Finance & Accounting",
                "Public Administration & Polity",
                "Hardware, CAD & Core Engineering",
                "Legal Analysis & Research",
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
                              specialization: "Engineering",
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
          </div>
        </section>
      )}

      {/* WORKING PROFESSIONALS: Focused on professional domain, tasks enjoyed, and career pivot (No school questions) */}
      {stage === "working-professional" && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-200">Current Professional Role</label>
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
                          currentRole: "",
                          currentIndustry: "Technology",
                          yearsOfExperience: 3,
                          currentSkills: ["System Design"],
                          targetRole: "",
                          targetIndustry: "Technology",
                          transitionGoal: "switch-role",
                          upskillingInterests: [],
                        }),
                        currentRole: e.target.value,
                      },
                    },
                  }))
                }
                placeholder="e.g. Senior QA Engineer / Financial Analyst"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-200">Target Role / Career Pivot Goal</label>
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
                          currentIndustry: "Technology",
                          yearsOfExperience: 3,
                          currentSkills: [],
                          targetRole: "",
                          targetIndustry: "Technology",
                          transitionGoal: "switch-role",
                          upskillingInterests: [],
                        }),
                        targetRole: e.target.value,
                      },
                    },
                  }))
                }
                placeholder="e.g. Lead Architect / IAS Officer / Product VP"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-700 bg-[#0B1221] text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Work Tasks You Most Enjoy Day-to-Day</span>
              </label>
              <span className="text-[10px] text-slate-400">Select what energizes you</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                "Designing Scalable Systems Architecture",
                "Mentoring & Technical Team Leadership",
                "Strategic Business & Market Decisions",
                "Deep Analytical Problem-Solving",
                "Public Service & Regulatory Policy",
                "Cross-Functional Product Direction",
              ].map((task) => {
                const selected = draft.discoveryTraits.naturalActivities?.includes(task);
                return (
                  <button
                    key={task}
                    type="button"
                    onClick={() => toggleTraitArrayItem("naturalActivities", task)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                        : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {task}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: Work Tasks / Subjects to Avoid or Dislike */}
      <section className="space-y-2 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <ThumbsDown className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {stage === "working-professional" || stage === "post-graduate"
                ? "Work Tasks & Environments to Avoid"
                : "Subjects & Academic Topics You Dislike"}
            </span>
          </label>
          <span className="text-[10px] text-slate-500">Optional · Helps filter out poor fits</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            stage === "working-professional" || stage === "post-graduate"
              ? "Repetitive manual firefighting"
              : "Rote memorization & lengthy essays",
            stage === "working-professional" || stage === "post-graduate"
              ? "Cold sales & quota pressure"
              : "Heavy pure mathematics",
            stage === "working-professional" || stage === "post-graduate"
              ? "Rigid bureaucratic slow approvals"
              : "Biology & lab dissections",
            stage === "working-professional" || stage === "post-graduate"
              ? "Pure maintenance of legacy code"
              : "Pure coding & debugging",
            stage === "working-professional" || stage === "post-graduate"
              ? "Excessive non-technical meetings"
              : "Government exam syllabus",
            stage === "working-professional" || stage === "post-graduate"
              ? "Unpredictable 70+ hour overtime"
              : "Drawing & visual craft",
          ].map((item) => {
            const selected = draft.discoveryTraits.dislikedSubjects?.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleTraitArrayItem("dislikedSubjects", item)}
                className={`p-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-200"
                    : "border-slate-800 bg-[#0B1221] text-slate-400 hover:border-slate-700"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: Hobbies & Activities Naturally Enjoyed */}
      <section className="space-y-2 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>Hobbies &amp; Activities You Naturally Enjoy</span>
          </label>
          <span className="text-[10px] text-slate-400">Select all that apply</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            "Building apps, websites or models",
            "Analyzing financial stocks & crypto",
            "Debating, writing & public speaking",
            "Sketching, digital art & video editing",
            "Volunteering & social welfare projects",
            "Fitness, outdoor sports & trekking",
            "Reading non-fiction, history & policy",
            "Tinkering with hardware & electronics",
            "Organizing teams & student events",
          ].map((act) => {
            const selected =
              draft.discoveryTraits.naturalActivities?.includes(act) ||
              draft.discoveryTraits.hobbiesAndActivities?.includes(act);
            return (
              <button
                key={act}
                type="button"
                onClick={() => toggleTraitArrayItem("naturalActivities", act)}
                className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white"
                    : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                }`}
              >
                {act}
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: Self-Identified Core Strengths */}
      <section className="space-y-2 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />
            <span>Self-Identified Core Strengths</span>
          </label>
          <span className="text-[10px] text-slate-400">What are you naturally best at?</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            "Logical problem solving & math",
            "Clear writing & articulation",
            "Creative visual imagination",
            "Empathy & understanding people",
            "Disciplined long-term focus",
            "Fast execution & prototyping",
            "Crisis decision-making",
            "Attention to detail & accuracy",
            "Team leadership & motivation",
          ].map((str) => {
            const selected = draft.discoveryTraits.selfStrengths?.includes(str);
            return (
              <button
                key={str}
                type="button"
                onClick={() => toggleTraitArrayItem("selfStrengths", str)}
                className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200 font-medium"
                    : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                }`}
              >
                {str}
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 5: Sector & Industry Affinity (All 12 Sectors) */}
      <section className="space-y-2 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Sectors &amp; Industries of Interest</span>
          </label>
          <span className="text-[10px] text-slate-400">Do not limit to IT — explore all 12</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            { id: "it-technology" as const, label: "IT & Software Technology" },
            { id: "government-civil-services" as const, label: "Government & Civil Services" },
            { id: "banking-finance" as const, label: "Banking & Financial Markets" },
            { id: "management-business" as const, label: "Management Consulting & Business" },
            { id: "engineering-core" as const, label: "Engineering & Core Industries" },
            { id: "healthcare-life-sciences" as const, label: "Healthcare & Life Sciences" },
            { id: "law-legal" as const, label: "Law & Constitutional Services" },
            { id: "education-research" as const, label: "Education & Scientific Research" },
            { id: "defence-public-safety" as const, label: "Defence & Public Safety" },
            { id: "entrepreneurship-startups" as const, label: "Entrepreneurship & Startups" },
            { id: "design-media-creative" as const, label: "Design, Media & Creative" },
            { id: "social-sciences-policy" as const, label: "Social Sciences & Public Policy" },
          ].map((sec) => {
            const selected = draft.discoveryTraits.sectorAffinities?.includes(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => toggleSectorAffinity(sec.id)}
                className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "bg-[#8B5CF6]/15 border-[#8B5CF6] text-white font-medium"
                    : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: Preferred Working Environment */}
      <section className="space-y-2 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200">Preferred Working Environment</label>
          <span className="text-[10px] text-slate-400">Where do you do your best work?</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            "Flexible Remote / Hybrid Setup",
            "High-Growth Agile Startup",
            "Established Global Enterprise / MNC",
            "Public Sector / Government Office",
            "Academic Campus / Research Lab",
            "Hospital / Clinical Care Facility",
            "Outdoor Operational / Field Work",
          ].map((env) => {
            const selected = draft.discoveryTraits.workingEnvironments?.includes(env);
            return (
              <button
                key={env}
                type="button"
                onClick={() => toggleTraitArrayItem("workingEnvironments", env)}
                className={`p-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "bg-[#3B82F6]/15 border-[#3B82F6] text-white font-medium"
                    : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                }`}
              >
                {env}
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 7: Career Priorities */}
      <section className="space-y-2 pt-3 border-t border-slate-800/80">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Key Career Priorities</span>
          </label>
          <span className="text-[10px] text-slate-400">What matters most in your career?</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            "High Income & Wealth Creation",
            "Job Stability & Pension Security",
            "Direct Social Impact & Public Service",
            "Creative Freedom & Self-Expression",
            "Healthy Work-Life Balance",
            "Global Mobility & International Relocation",
            "Fast Rapid Career Progression",
          ].map((prio) => {
            const selected = draft.discoveryTraits.careerPriorities?.includes(prio);
            return (
              <button
                key={prio}
                type="button"
                onClick={() => toggleTraitArrayItem("careerPriorities", prio)}
                className={`p-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                  selected
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200 font-medium"
                    : "border-slate-800 bg-[#0B1221] text-slate-300 hover:border-slate-700"
                }`}
              >
                {prio}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
