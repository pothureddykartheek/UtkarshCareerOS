import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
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

export interface StreamOption {
  id: string;
  code: string;
  title: string;
  subjects: string;
  difficulty: "Moderate" | "Challenging" | "Intensive";
  futureDegrees: string[];
  careerPaths: string[];
  description: string;
}

const STREAM_CATALOG: StreamOption[] = [
  {
    id: "mpc",
    code: "MPC",
    title: "Maths, Physics, Chemistry",
    subjects: "Mathematics, Physics, Chemistry, English",
    difficulty: "Challenging",
    futureDegrees: ["B.Tech / B.E.", "B.Arch", "B.Sc Computing", "NDA / Defence"],
    careerPaths: ["Software Engineering", "AI & Robotics", "Civil Services", "Aeronautical / Core Eng"],
    description: "The premier science stream for students targeting engineering, technology, aviation, and analytical fields.",
  },
  {
    id: "bipc",
    code: "BiPC",
    title: "Biology, Physics, Chemistry",
    subjects: "Biology (Botany & Zoology), Physics, Chemistry, English",
    difficulty: "Intensive",
    futureDegrees: ["MBBS / BDS", "B.Pharm", "Biotechnology", "Veterinary / Agri"],
    careerPaths: ["Medicine & Surgery", "Biotech Research", "Pharmacology", "Public Health"],
    description: "The classic pathway for students passionate about medical sciences, healthcare, biology, and life sciences.",
  },
  {
    id: "mec",
    code: "MEC",
    title: "Maths, Economics, Commerce",
    subjects: "Mathematics, Economics, Commerce, Accountancy",
    difficulty: "Moderate",
    futureDegrees: ["B.Com", "BBA / BMS", "CA / CMA Foundation", "B.Sc Economics"],
    careerPaths: ["Financial Analysis", "Chartered Accountancy", "Investment Banking", "Product Growth"],
    description: "Combines mathematical rigor with commerce and business, opening doors to top business and finance roles.",
  },
  {
    id: "cec",
    code: "CEC",
    title: "Commerce, Economics, Civics",
    subjects: "Commerce, Economics, Civics / Political Science",
    difficulty: "Moderate",
    futureDegrees: ["B.Com", "BBA", "B.A. Economics", "Law (Integrated LLB)"],
    careerPaths: ["Business Management", "Corporate Law", "Civil Services", "Banking"],
    description: "Focuses on commercial principles, economic policy, and governance with less mathematics load.",
  },
  {
    id: "hec",
    code: "HEC",
    title: "History, Economics, Civics",
    subjects: "History, Economics, Civics / Sociology",
    difficulty: "Moderate",
    futureDegrees: ["B.A. Humanities", "B.A. Political Science", "Law (CLAT)", "Journalism"],
    careerPaths: ["Civil Services (UPSC)", "Journalism & Media", "Legal Practice", "Public Policy"],
    description: "Ideal for students aiming for competitive examinations (UPSC, State Services), legal careers, and policy research.",
  },
  {
    id: "polytechnic",
    code: "Diploma",
    title: "Polytechnic 3-Year Diploma",
    subjects: "Applied Engineering, Lab Practice, Mathematics, Workshop",
    difficulty: "Challenging",
    futureDegrees: ["Lateral Entry B.Tech (2nd Year)", "Advanced Diploma"],
    careerPaths: ["Junior Engineer", "CAD Designer", "Technical Specialist", "Industrial Ops"],
    description: "Hands-on vocational technical education providing direct technical employment or lateral entry into 2nd-year BTech.",
  },
];

export function Class10Dashboard() {
  const { profile, saveProfile, pinTargetCareer } = useCareerOS();

  const [activeTab, setActiveTab] = useState<"streams" | "careers" | "roadmap">("streams");
  const [selectedStreamId, setSelectedStreamId] = useState<string>("mpc");

  const readiness = computeCareerReadinessScore(profile);
  const actions = generateNextBestActions(profile);

  const selectedStream = STREAM_CATALOG.find((s) => s.id === selectedStreamId) || STREAM_CATALOG[0];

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

  async function handleSelectPreferredStream(code: string) {
    const updatedStageData = {
      ...profile.stageData,
      class10: {
        ...(profile.stageData.class10 || {
          educationStatus: "Class 10 Student",
          board: "CBSE",
          favoriteSchoolSubjects: ["Mathematics", "Science"],
          careerInterests: ["Technology & Software"],
          locationPreference: "State / Metro",
          languagePreference: "English",
        }),
        preferredStream: code as any,
      },
    };
    await saveProfile({
      ...profile,
      stageData: updatedStageData,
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
              <span>After Class 10 · Foundation Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Stream Decision & Future Career Roadmap
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Compare 10+2 streams (MPC, BiPC, MEC, CEC, Diploma), discover aligned degrees, and build early career clarity without guesswork.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="px-4 py-3 rounded-xl border border-slate-800 bg-[#0B1221] text-right">
              <div className="text-[11px] text-slate-400">Stream Clarity Score</div>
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
            onClick={() => setActiveTab("streams")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "streams"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Stream Explorer (MPC vs BiPC vs MEC)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("careers")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "careers"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            School-to-Career Explorer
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
            Education Pathway (10th → UG)
          </button>
        </div>
      </section>

      {/* Main Stage Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Active Tab Content */}
        <div className="lg:col-span-2 space-y-6">
          {activeTab === "streams" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white">Compare 10+2 Streams</h2>
                    <p className="text-xs text-slate-400">
                      Select any stream to inspect subjects, future degrees, and career avenues.
                    </p>
                  </div>
                  <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800 text-slate-300">
                    6 Options
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {STREAM_CATALOG.map((st) => {
                    const isSelected = selectedStreamId === st.id;
                    const isPreferred = profile.stageData.class10?.preferredStream === st.code;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedStreamId(st.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          isSelected
                            ? "border-[#3B82F6] bg-[#3B82F6]/10 shadow-lg"
                            : "border-slate-800 bg-[#0B1221] hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold font-mono text-[#3B82F6]">
                            {st.code}
                          </span>
                          {isPreferred && (
                            <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                              Saved
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-white leading-tight">
                          {st.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {st.difficulty}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Stream Deep Dive Card */}
                <div className="p-5 rounded-xl border border-slate-800 bg-[#0B1221] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <div className="text-xs font-mono text-[#3B82F6]">{selectedStream.code} Overview</div>
                      <h3 className="text-base font-bold text-white">{selectedStream.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectPreferredStream(selectedStream.code)}
                      className="px-4 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-blue-600 text-xs font-medium text-white transition-colors cursor-pointer self-start sm:self-auto"
                    >
                      Set as My Preferred Stream
                    </button>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {selectedStream.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
                    <div className="p-3 rounded-lg border border-slate-800 bg-[#111B2E] space-y-1">
                      <span className="text-[11px] font-semibold text-slate-400">Core Subjects</span>
                      <p className="text-slate-200">{selectedStream.subjects}</p>
                    </div>

                    <div className="p-3 rounded-lg border border-slate-800 bg-[#111B2E] space-y-1">
                      <span className="text-[11px] font-semibold text-slate-400">Future Undergraduate Degrees</span>
                      <p className="text-slate-200">{selectedStream.futureDegrees.join(" · ")}</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-800 bg-[#111B2E] space-y-1 text-xs">
                    <span className="text-[11px] font-semibold text-slate-400">Direct Career Directions</span>
                    <p className="text-slate-200">{selectedStream.careerPaths.join(" · ")}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "careers" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
              <h2 className="text-lg font-bold text-white">Curated Paths for School Students</h2>
              <p className="text-xs text-slate-400">
                Explore popular tech, engineering, and product careers suitable for early goal alignment.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {CAREER_CATALOG.slice(0, 6).map((track) => {
                  const isPinned = profile.careerState.targetCareerId === track.id;
                  return (
                    <div
                      key={track.id}
                      className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                          <span>{track.domain}</span>
                          <span>Coding {track.codingIntensity}/5</span>
                        </div>
                        <h3 className="text-sm font-bold text-white">{track.title}</h3>
                        <p className="text-xs text-slate-400">{track.tagline}</p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                        <span className="text-[11px] text-[#8B5CF6]">
                          {track.beginnerFriendly ? "Beginner Friendly" : "Moderate Ramp"}
                        </span>
                        <button
                          type="button"
                          onClick={() => pinTargetCareer(track.id)}
                          className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                            isPinned
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : "bg-slate-800 hover:bg-slate-700 text-white"
                          }`}
                        >
                          {isPinned ? "Target Pinned" : "Pin Target"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "roadmap" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-6">
              <h2 className="text-lg font-bold text-white">4-Year Education Pathway</h2>
              <p className="text-xs text-slate-400">
                Standard progression timeline from 10th grade to professional entry.
              </p>

              <div className="space-y-4">
                {[
                  {
                    step: "Phase 1: Class 10 Board & Stream Lock-in",
                    time: "Current Year",
                    desc: "Focus on strong board scores in Math and Science. Finalize admission into MPC / MEC / BiPC or Polytechnic.",
                  },
                  {
                    step: "Phase 2: Intermediate (11th & 12th) / Diploma",
                    time: "Next 2 Years",
                    desc: "Master foundational concepts. Prepare for state CETs, JEE, NEET, or complete technical diploma workshops.",
                  },
                  {
                    step: "Phase 3: Undergraduate Degree (B.Tech / B.Sc / B.Com)",
                    time: "Years 3–6",
                    desc: "Enroll in target college. Build projects, practical coding skills, and participate in hackathons & internships.",
                  },
                  {
                    step: "Phase 4: Professional Career Launch",
                    time: "Post-Graduation",
                    desc: "Transition into target engineering, finance, or design role with competitive compensation.",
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

        {/* Right Column: Next Best Actions & Readiness */}
        <div className="space-y-6">
          {/* Next Best Actions Checklist */}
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

          {/* Readiness Score Breakdown */}
          <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Foundation Readiness</span>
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
