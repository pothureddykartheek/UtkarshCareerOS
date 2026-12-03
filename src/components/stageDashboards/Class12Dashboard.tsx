import { useState } from "react";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  GraduationCap,
  Layers,
  MapPin,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useCareerOS } from "../../context/CareerOSContext.tsx";
import { CAREER_CATALOG } from "../../data/careerCatalog.ts";
import {
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../../domain/careerIntelligence.ts";

export interface ExamInfo {
  id: string;
  name: string;
  targetDegree: string;
  conductedBy: string;
  difficulty: "High" | "Very High" | "Moderate";
  keySubjects: string;
  typicalMonth: string;
}

const ENTRANCE_EXAMS: ExamInfo[] = [
  {
    id: "jee-main",
    name: "JEE Main",
    targetDegree: "B.Tech / B.E. (NITs, IIITs, CFTIs)",
    conductedBy: "National Testing Agency (NTA)",
    difficulty: "High",
    keySubjects: "Physics, Chemistry, Mathematics",
    typicalMonth: "January & April",
  },
  {
    id: "jee-adv",
    name: "JEE Advanced",
    targetDegree: "B.Tech (23 Indian Institutes of Technology - IITs)",
    conductedBy: "Rotating IIT",
    difficulty: "Very High",
    keySubjects: "Advanced Physics, Chemistry, Mathematics",
    typicalMonth: "May / June",
  },
  {
    id: "neet-ug",
    name: "NEET UG",
    targetDegree: "MBBS, BDS, AYUSH, Veterinary",
    conductedBy: "NTA",
    difficulty: "Very High",
    keySubjects: "Biology (Botany & Zoology), Physics, Chemistry",
    typicalMonth: "May",
  },
  {
    id: "cuet-ug",
    name: "CUET UG",
    targetDegree: "B.Sc, B.Com, B.A., BBA (Central & State Univs)",
    conductedBy: "NTA",
    difficulty: "Moderate",
    keySubjects: "Domain Subjects + General Test + Language",
    typicalMonth: "May",
  },
  {
    id: "eapcet",
    name: "State CET (EAPCET / MHT-CET / KCET)",
    targetDegree: "B.Tech & Pharmacy in Top State Universities",
    conductedBy: "State Higher Education Councils",
    difficulty: "Moderate",
    keySubjects: "Maths/Bio, Physics, Chemistry",
    typicalMonth: "May / June",
  },
  {
    id: "bitsat",
    name: "BITSAT",
    targetDegree: "B.E. (BITS Pilani, Goa, Hyderabad)",
    conductedBy: "BITS Pilani",
    difficulty: "High",
    keySubjects: "Physics, Chemistry, Maths, English & Logic",
    typicalMonth: "May & June",
  },
];

export interface CollegeInfo {
  id: string;
  name: string;
  tier: string;
  location: string;
  popularCourses: string[];
  acceptedExams: string[];
}

const TOP_COLLEGES: CollegeInfo[] = [
  {
    id: "iit-bombay",
    name: "Indian Institute of Technology (IIT Bombay / Delhi / Madras)",
    tier: "Tier 1 - Premier National",
    location: "Mumbai / Delhi / Chennai",
    popularCourses: ["B.Tech CSE", "B.Tech Electrical", "B.Tech Mechanical"],
    acceptedExams: ["JEE Advanced"],
  },
  {
    id: "nit-trichy",
    name: "National Institute of Technology (NIT Trichy / Surathkal / Warangal)",
    tier: "Tier 1 - Premier Central",
    location: "Trichy / Karnataka / Telangana",
    popularCourses: ["B.Tech CSE", "B.Tech ECE", "B.Tech IT"],
    acceptedExams: ["JEE Main"],
  },
  {
    id: "bits-pilani",
    name: "BITS Pilani (Pilani / Goa / Hyderabad)",
    tier: "Tier 1 - Premier Deemed",
    location: "Rajasthan / Goa / Hyderabad",
    popularCourses: ["B.E. Computer Science", "B.E. Electronics"],
    acceptedExams: ["BITSAT"],
  },
  {
    id: "du-stephens",
    name: "Delhi University / Central Universities (St. Stephen's, SRCC, BHU)",
    tier: "Tier 1 - Central Universities",
    location: "New Delhi / Varanasi",
    popularCourses: ["B.Sc Computer Science", "B.Com (Hons)", "B.A. Economics"],
    acceptedExams: ["CUET UG"],
  },
];

export function Class12Dashboard() {
  const { profile, saveProfile, pinTargetCareer } = useCareerOS();

  const [activeTab, setActiveTab] = useState<"exams" | "colleges" | "roadmap">("exams");
  const readiness = computeCareerReadinessScore(profile);
  const actions = generateNextBestActions(profile);

  async function handleToggleAction(actionId: string, isCompleted: boolean) {
    const existing = new Set(profile.discoveryOutputs.completedActionIds || []);
    if (isCompleted) {
      existing.delete(actionId);
    } else {
      existing.add(actionId);
    }
    await saveProfile({
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        completedActionIds: Array.from(existing),
      },
    });
  }

  async function handleToggleExam(examName: string) {
    const current = profile.stageData.class12?.entranceExamInterests || [];
    const updated = current.includes(examName)
      ? current.filter((e) => e !== examName)
      : [...current, examName];

    await saveProfile({
      ...profile,
      stageData: {
        ...profile.stageData,
        class12: {
          ...(profile.stageData.class12 || {
            stream: "MPC",
            board: "CBSE",
            completionYear: 2026,
            preferredUgCourses: ["B.Tech / B.E."],
            targetColleges: [],
            locationPreference: "Metro / Pan-India",
            careerInterests: ["Software & AI"],
          }),
          entranceExamInterests: updated,
        },
      },
    });
  }

  return (
    <div className="space-y-6">
      {/* Stage Header Banner */}
      <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#3B82F6]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/30 text-xs font-medium text-[#3B82F6]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Intermediate / Class 12 · College & Entrance Navigator</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Entrance Exam Planner & College Admissions
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Track entrance deadlines, target universities, cutoff benchmarks, and admissions roadmaps tailored to your stream.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="px-4 py-3 rounded-xl border border-slate-800 bg-[#0B1221] text-right">
              <div className="text-[11px] text-slate-400">Admissions Readiness</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-[#3B82F6]">
                {readiness.overallScore}/100
              </div>
            </div>
          </div>
        </div>

        {/* Sub-tab navigation */}
        <div className="flex items-center gap-2 pt-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab("exams")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "exams"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Entrance Exam Planner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("colleges")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "colleges"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Course & College Explorer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("roadmap")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "roadmap"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Admissions Roadmap
          </button>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === "exams" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Target Entrance Exams</h2>
                  <p className="text-xs text-slate-400">
                    Select exams you are preparing for to track milestones and syllabus checklists.
                  </p>
                </div>
                <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800 text-slate-300">
                  {profile.stageData.class12?.entranceExamInterests?.length || 0} Targeted
                </span>
              </div>

              <div className="space-y-3">
                {ENTRANCE_EXAMS.map((exam) => {
                  const isTargeted = profile.stageData.class12?.entranceExamInterests?.includes(exam.name);
                  return (
                    <div
                      key={exam.id}
                      className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isTargeted
                          ? "border-[#3B82F6] bg-[#3B82F6]/5 shadow-md"
                          : "border-slate-800 bg-[#0B1221]"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-sm font-bold text-white">{exam.name}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {exam.difficulty} Difficulty
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">· {exam.typicalMonth}</span>
                        </div>
                        <p className="text-xs text-slate-300">{exam.targetDegree}</p>
                        <div className="text-[11px] text-slate-400">
                          <span className="font-medium text-slate-400">Subjects:</span> {exam.keySubjects}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleExam(exam.name)}
                        className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                          isTargeted
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-[#3B82F6] hover:bg-blue-600 text-white"
                        }`}
                      >
                        {isTargeted ? "In My Target List" : "+ Add to Targets"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "colleges" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Target Colleges & Cutoff Benchmarks</h2>
              <p className="text-xs text-slate-400">
                Representative top institutions and accepted entrance exams for undergraduate admission.
              </p>

              <div className="space-y-3">
                {TOP_COLLEGES.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-mono">{c.tier}</span>
                      <span className="text-slate-400">{c.location}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{c.name}</h3>
                    <div className="text-xs text-slate-300">
                      <span className="font-medium text-slate-400">Popular Courses:</span> {c.popularCourses.join(", ")}
                    </div>
                    <div className="text-xs text-[#8B5CF6]">
                      <span className="font-medium">Accepted Gateway:</span> {c.acceptedExams.join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "roadmap" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-6">
              <h2 className="text-lg font-bold text-white">Class 12 Admissions Timeline</h2>
              <p className="text-xs text-slate-400">
                Critical checkpoints from board preparation to first-year college orientation.
              </p>

              <div className="space-y-4">
                {[
                  {
                    step: "Checkpoint 1: Entrance Registration & Mock Season",
                    time: "Nov – Jan",
                    desc: "Register for JEE Main Session 1, CUET, and state CETs. Complete full-length syllabus revision and mock test analysis.",
                  },
                  {
                    step: "Checkpoint 2: 12th Board Examinations",
                    time: "Feb – Mar",
                    desc: "Score high aggregate percentages in physics, chemistry, mathematics / biology (qualifying criteria for top universities).",
                  },
                  {
                    step: "Checkpoint 3: JEE Session 2, NEET & State CETs",
                    time: "Apr – May",
                    desc: "Attempt Session 2 exams with refreshed accuracy. Target highest percentile score to maximize seat allotment rank.",
                  },
                  {
                    step: "Checkpoint 4: Centralized Counseling & Seat Acceptance",
                    time: "Jun – Aug",
                    desc: "Participate in JoSAA / CSAB, state counseling rounds, and verify document prerequisites for final seat acceptance.",
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] flex items-start gap-4"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/20 border border-[#3B82F6]/30 flex items-center justify-center font-mono font-bold text-[#3B82F6] shrink-0 text-xs">
                      0{idx + 1}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{item.step}</h4>
                        <span className="text-[11px] font-mono text-slate-400">· {item.time}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Actions & Readiness */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-[#3B82F6]" />
                <span>Next Best Actions</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                {actions.filter((a) => a.completed).length}/{actions.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {actions.map((act) => {
                const isDone = act.completed;
                return (
                  <div
                    key={act.id}
                    className={`p-3 rounded-lg border transition-all text-left flex items-start gap-3 ${
                      isDone
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-slate-800 bg-[#0B1221]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleAction(act.id, isDone)}
                      aria-label="Toggle action"
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                        isDone
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-slate-700 bg-slate-800 hover:border-slate-500 text-transparent"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="space-y-0.5 min-w-0">
                      <div className={`text-xs font-semibold ${isDone ? "line-through text-slate-400" : "text-white"}`}>
                        {act.title}
                      </div>
                      <div className="text-[11px] text-slate-400">{act.reason}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Admissions Readiness</span>
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {readiness.summary}
            </p>

            <div className="space-y-3 pt-2">
              {readiness.categories.map((c) => (
                <div key={c.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">{c.title}</span>
                    <span className="font-mono tabular-nums text-[#3B82F6]">{c.score}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6]"
                      style={{ width: `${c.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
