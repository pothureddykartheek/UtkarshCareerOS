import { useState } from "react";
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Code2,
  Cpu,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useCareerOS } from "../../context/CareerOSContext.tsx";
import { CAREER_CATALOG, getCareerTrackById } from "../../data/careerCatalog.ts";
import {
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../../domain/careerIntelligence.ts";

export function WorkingProfessionalDashboard() {
  const { profile, saveProfile, pinTargetCareer, targetCareerTitle } = useCareerOS();

  const [activeTab, setActiveTab] = useState<"switch" | "upskilling" | "promotion">("switch");
  const readiness = computeCareerReadinessScore(profile);
  const actions = generateNextBestActions(profile);

  const wp = profile.stageData.workingProfessional;
  const currentRole = wp?.currentRole || "Software Engineer";
  const targetCareer = getCareerTrackById(profile.careerState.targetCareerId || "") || CAREER_CATALOG[0];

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
              <span>Working Professional · Career Transition & Promotion Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Skill Delta, System Architecture & Role Promotion
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Current Role: <span className="text-white font-medium">{currentRole} ({wp?.yearsOfExperience || 1} yrs exp)</span> → Target: <span className="text-[#3B82F6] font-medium">{targetCareer.title}</span>
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="px-4 py-3 rounded-xl border border-slate-800 bg-[#0B1221] text-right">
              <div className="text-[11px] text-slate-400">Transition Readiness</div>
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
            onClick={() => setActiveTab("switch")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "switch"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Career Switch & Skill Delta
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("upskilling")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "upskilling"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Advanced Upskilling (System Design & Cloud)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("promotion")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "promotion"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Promotion & Growth Strategy
          </button>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === "switch" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Skill Delta Analysis</h2>
              <p className="text-xs text-slate-400">
                Comparing your current baseline in <span className="text-white">{currentRole}</span> against senior requirements for <span className="text-white">{targetCareer.title}</span>.
              </p>

              <div className="space-y-3 pt-2">
                {targetCareer.coreSkills.map((req) => {
                  const currentProf = profile.currentSkills.find((s) => s.skillId === req.skillId)?.proficiency || "none";
                  const isReady = currentProf === "intermediate";
                  return (
                    <div
                      key={req.skillId}
                      className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{req.name}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {req.priority}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          Current status: <span className="font-medium text-slate-200 uppercase">{currentProf}</span> · Target: <span className="text-[#3B82F6] font-medium">INTERMEDIATE</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs px-2.5 py-1 rounded font-medium ${
                            isReady
                              ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                          }`}
                        >
                          {isReady ? "Delta Closed" : "Skill Gap Identified"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "upskilling" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Advanced Specialization Modules</h2>
              <p className="text-xs text-slate-400">
                High-leverage engineering capabilities demanded by top tier product organizations.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    title: "System Design & Distributed Architectures",
                    desc: "Load balancers, sharding, caching strategies (Redis), message queues (Kafka), and event-driven architectures.",
                  },
                  {
                    title: "Cloud & Container Orchestration (AWS/GCP/K8s)",
                    desc: "Docker containerization, Kubernetes pods & deployments, Terraform infrastructure-as-code, CI/CD pipelines.",
                  },
                  {
                    title: "Generative AI & Agentic Systems",
                    desc: "LLM integration, Retrieval-Augmented Generation (RAG), vector databases (pgvector), and function calling.",
                  },
                  {
                    title: "Performance Engineering & Observability",
                    desc: "Prometheus, Grafana, OpenTelemetry, profiling memory leaks, and optimizing database query plans.",
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-[#3B82F6]" />
                      <span>{item.title}</span>
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "promotion" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Promotion & Leadership Strategy</h2>
              <p className="text-xs text-slate-400">
                Tactics to build business visibility and advance from Mid-Level to Senior / Lead Engineer.
              </p>

              <div className="space-y-3">
                {[
                  {
                    pillar: "Pillar 1: Quantifiable Business Impact",
                    action: "Tie technical deliverables to revenue, latency improvements, or cost reductions.",
                  },
                  {
                    pillar: "Pillar 2: Technical Leadership & RFCs",
                    action: "Author Request-for-Comments (RFC) documents and drive consensus on architectural decisions.",
                  },
                  {
                    pillar: "Pillar 3: Mentorship & Knowledge Multiplier",
                    action: "Conduct code reviews, mentor junior engineers, and improve team developer productivity tooling.",
                  },
                  {
                    pillar: "Pillar 4: Proactive Manager Alignment",
                    action: "Schedule monthly 1:1 career checkpoint discussions with explicit promotion expectation criteria.",
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1">
                    <div className="text-sm font-bold text-white">{item.pillar}</div>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.action}</p>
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
              <span>Transition Readiness</span>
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
