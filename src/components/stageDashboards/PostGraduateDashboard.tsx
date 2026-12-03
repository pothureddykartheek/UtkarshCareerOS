import { useState } from "react";
import {
  Award,
  Briefcase,
  CheckCircle2,
  FileCheck,
  GraduationCap,
  Layers,
  Send,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useCareerOS } from "../../context/CareerOSContext.tsx";
import { CAREER_CATALOG, getCareerTrackById } from "../../data/careerCatalog.ts";
import {
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../../domain/careerIntelligence.ts";

export function PostGraduateDashboard() {
  const { profile, saveProfile, pinTargetCareer, targetCareerTitle } = useCareerOS();

  const [activeTab, setActiveTab] = useState<"jobs" | "interview" | "higherStudies">("jobs");
  const readiness = computeCareerReadinessScore(profile);
  const actions = generateNextBestActions(profile);

  const pg = profile.stageData.postGraduate;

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

  return (
    <div className="space-y-6">
      {/* Stage Header Banner */}
      <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#3B82F6]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/30 text-xs font-medium text-[#3B82F6]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>After Graduation · Career Accelerator & Job Launch</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Job Search, Technical Interviews & Higher Studies
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Graduate: {pg?.completedDegree || profile.identity.degreeProgram} ({pg?.specialization || profile.identity.branch}) · Target: <span className="text-white font-medium">{targetCareerTitle || "Unpinned"}</span>
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="px-4 py-3 rounded-xl border border-slate-800 bg-[#0B1221] text-right">
              <div className="text-[11px] text-slate-400">Job Readiness</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-[#3B82F6]">
                {readiness.overallScore}/100
              </div>
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 pt-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab("jobs")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "jobs"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Job Search Pipeline
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("interview")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "interview"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Interview Preparation Drills
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("higherStudies")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "higherStudies"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Higher Studies (GATE / CAT / MS Abroad)
          </button>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === "jobs" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Entry-Level Job Search Pipeline</h2>
              <p className="text-xs text-slate-400">
                Key stages to transform cold applications into high-probability interview callbacks.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {[
                  {
                    stage: "1. ATS-Compliant Resume",
                    status: "Ready",
                    tip: "Single page, quantifiable metrics (e.g. 'Reduced latency by 20%'), clean Markdown format.",
                  },
                  {
                    stage: "2. Live Portfolio Demo",
                    status: "Essential",
                    tip: "Pinned GitHub repositories with live deployed URLs, Swagger/REST docs, and unit tests.",
                  },
                  {
                    stage: "3. Direct Referrals & Outbound",
                    status: "High Signal",
                    tip: "Connect with alumni and engineering peers on LinkedIn with 2-line personalized messages.",
                  },
                  {
                    stage: "4. Targeted Applications",
                    status: "Pacing",
                    tip: "Maintain 5-10 tailored applications weekly across verified company career portals.",
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{item.stage}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-[#3B82F6]">
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.tip}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "interview" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Technical & Behavioral Interview Prep</h2>
              <p className="text-xs text-slate-400">
                Master the 3-stage hiring funnel used by technology companies and startups.
              </p>

              <div className="space-y-3">
                {[
                  {
                    round: "Round 1: Online Coding Assessment (OA)",
                    format: "60–90 min timed test",
                    focus: "2 medium DSA problems (Arrays, HashMaps, Binary Search, Strings) + SQL query.",
                  },
                  {
                    round: "Round 2: Technical Deep Dive & Live Coding",
                    format: "45–60 min video pair-programming",
                    focus: "Explaining thought process, code cleanliness, edge cases, and time/space complexity.",
                  },
                  {
                    round: "Round 3: System Architecture & Project Walkthrough",
                    format: "45 min technical discussion",
                    focus: "Explaining architectural decisions, database schemas, API design, and trade-offs.",
                  },
                  {
                    round: "Round 4: Behavioral & Culture Alignment (STAR)",
                    format: "30 min hiring manager chat",
                    focus: "Situation, Task, Action, Result stories showcasing conflict resolution and ownership.",
                  },
                ].map((r, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{r.round}</span>
                      <span className="text-slate-400 font-mono">{r.format}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{r.focus}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "higherStudies" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Higher Studies & Competitive Exam Pathways</h2>
              <p className="text-xs text-slate-400">
                Alternative acceleration tracks for advanced specialization and research.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    title: "GATE (Graduate Aptitude Test in Engineering)",
                    desc: "Pathway for M.Tech at IITs/IISc and executive PSU appointments (ONGC, IOCL, BHEL).",
                    timeline: "Conducted in February annually.",
                  },
                  {
                    title: "CAT / XAT (Management Entrance)",
                    desc: "Gateway for MBA at IIMs, XLRI, and top business schools for product & consulting careers.",
                    timeline: "Conducted in November / December.",
                  },
                  {
                    title: "MS in Computer Science (US, Germany, Europe)",
                    desc: "Prerequisites: GRE, TOEFL/IELTS, Statement of Purpose (SOP), 3 Letters of Recommendation.",
                    timeline: "Fall intake deadlines: Dec – Feb.",
                  },
                  {
                    title: "UPSC / State Public Service Commission",
                    desc: "Civil services and administrative roles requiring structured general studies and optional subjects.",
                    timeline: "Prelims in May/June.",
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1.5">
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                    <div className="text-[11px] font-mono text-[#3B82F6]">{item.timeline}</div>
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
              <span>Job Readiness</span>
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
