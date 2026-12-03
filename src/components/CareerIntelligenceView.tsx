import { useState, useMemo } from "react";
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  HelpCircle,
  Layers,
  MapPin,
  ShieldAlert,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import {
  buildConnectedCareerGraph,
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../domain/careerIntelligence.ts";
import { CAREER_CATALOG, getCareerTrackById } from "../data/careerCatalog.ts";

export function CareerIntelligenceView() {
  const { profile, saveProfile, setActiveView, pinTargetCareer } = useCareerOS();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "graph" | "actions">("overview");

  const graphData = useMemo(() => buildConnectedCareerGraph(profile), [profile]);
  const readinessReport = useMemo(() => computeCareerReadinessScore(profile), [profile]);
  const nextActions = useMemo(() => generateNextBestActions(profile), [profile]);

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return graphData.nodes[0];
    return graphData.nodes.find((n) => n.id === selectedNodeId) ?? graphData.nodes[0];
  }, [graphData, selectedNodeId]);

  const targetCareer = getCareerTrackById(readinessReport.targetCareerId) ?? CAREER_CATALOG[0];

  async function handleToggleAction(actionId: string, currentCompleted: boolean) {
    const existingIds = new Set(profile.discoveryOutputs.completedActionIds ?? []);
    if (currentCompleted) {
      existingIds.delete(actionId);
    } else {
      existingIds.add(actionId);
    }

    const nextProfile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        completedActionIds: Array.from(existingIds),
      },
    };
    await saveProfile(nextProfile);
  }

  async function handleToggleMilestone(milestoneTitle: string) {
    const existing = new Set(profile.discoveryOutputs.completedMilestoneTitles ?? []);
    if (existing.has(milestoneTitle)) {
      existing.delete(milestoneTitle);
    } else {
      existing.add(milestoneTitle);
    }

    const nextProfile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        completedMilestoneTitles: Array.from(existing),
      },
    };
    await saveProfile(nextProfile);
  }

  async function handleToggleProject(projectTitle: string) {
    const existing = new Set(profile.discoveryOutputs.completedProjectTitles ?? []);
    if (existing.has(projectTitle)) {
      existing.delete(projectTitle);
    } else {
      existing.add(projectTitle);
    }

    const nextProfile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        completedProjectTitles: Array.from(existing),
      },
    };
    await saveProfile(nextProfile);
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#111B2E] p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#3B82F6]/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/30 text-xs font-medium text-[#3B82F6]">
              <Zap className="w-3.5 h-3.5" />
              <span>Career Intelligence Engine</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-[var(--font-display)] font-bold text-white tracking-tight">
              Readiness & Connected Career Graph
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Deterministic progress modeling linking your skills, roadmap milestones, learning activities, and projects around <span className="text-white font-medium">{targetCareer.title}</span>.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex flex-col items-end px-4 py-3 rounded-xl border border-slate-800 bg-[#0B1221]">
              <span className="text-xs text-slate-400">Readiness Score</span>
              <span className="text-2xl font-mono tabular-nums font-bold text-[#3B82F6]">
                {readinessReport.overallScore}/100
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveView("overview")}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-sm font-medium text-white transition-colors cursor-pointer shadow-lg shadow-[#3B82F6]/20"
            >
              <Compass className="w-4 h-4" />
              <span>Discovery Overview</span>
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 mt-6 border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "overview"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Readiness Breakdown
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("graph")}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "graph"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Connected Career Graph ({graphData.nodes.length} nodes)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("actions")}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "actions"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Next Best Actions ({nextActions.filter((a) => !a.completed).length} pending)
          </button>
        </div>
      </div>

      {/* Tab 1: Readiness Breakdown */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Transparent Readiness Breakdown</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Calculated from measurable student progress across 5 weighted categories.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-400">
                  Deterministic Engine
                </span>
              </div>

              <div className="space-y-4">
                {readinessReport.categories.map((cat) => (
                  <div key={cat.key} className="space-y-1.5 p-3 rounded-xl border border-slate-800/80 bg-[#0B1221]">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-200">{cat.title}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 font-mono">Weight: {Math.round(cat.weight * 100)}%</span>
                        <span className="font-mono tabular-nums font-bold text-[#3B82F6]">
                          {cat.score}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] transition-all duration-500"
                        style={{ width: `${cat.score}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                      <span>{cat.statusText}</span>
                      <span className="font-mono">+{cat.weightedScore} pts</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Missing Evidence Identification */}
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-bold text-white">Missing Evidence & Growth Gaps</h3>
              </div>
              <p className="text-xs text-slate-400">
                Actionable gaps identified by the career intelligence engine to increase your readiness score:
              </p>
              {readinessReport.missingEvidenceTotal.length === 0 ? (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Fantastic! No missing evidence identified in your current profile state.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {readinessReport.missingEvidenceTotal.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-300 p-2.5 rounded-lg border border-slate-800 bg-[#0B1221]">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right sidebar: Summary & Target Selector */}
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
              <h3 className="text-base font-bold text-white">Active Target Career</h3>
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8B5CF6]">
                    {targetCareer.domain}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    Coding {targetCareer.codingIntensity}/5
                  </span>
                </div>
                <h4 className="text-base font-bold text-white">{targetCareer.title}</h4>
                <p className="text-xs text-slate-400">{targetCareer.tagline}</p>
              </div>

              <div className="space-y-2 pt-2">
                <label className="text-xs font-medium text-slate-300">Switch Target Career</label>
                <select
                  value={targetCareer.id}
                  onChange={async (e) => {
                    await pinTargetCareer(e.target.value);
                  }}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-700 bg-[#0B1221] text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                >
                  {CAREER_CATALOG.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.title} ({track.domain})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#3B82F6]" />
                <span>Readiness Methodology</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {readinessReport.summary}
              </p>
              <div className="pt-2 text-[11px] text-slate-500 border-t border-slate-800">
                Note: Readiness measures technical preparedness and milestones, not employment probability.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Connected Career Graph */}
      {activeTab === "graph" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Graph Nodes List / Grid */}
          <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Connected Career Graph</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Nodes linked to <span className="text-white font-medium">{graphData.careerTitle}</span>. Click any node to inspect relationships.
                </p>
              </div>
              <span className="text-xs font-mono px-3 py-1 rounded bg-slate-800 text-slate-300">
                {graphData.nodes.length} Connected Elements
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {graphData.nodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? "border-[#3B82F6] bg-[#3B82F6]/10 shadow-lg"
                        : "border-slate-800 bg-[#0B1221] hover:border-slate-700 hover:bg-slate-900/60"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          {node.type}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded ${
                            node.status === "completed"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : node.status === "in-progress"
                              ? "bg-blue-500/20 text-blue-300"
                              : node.status === "target"
                              ? "bg-[#8B5CF6]/20 text-[#8B5CF6]"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {node.status}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{node.label}</h4>
                      {node.subLabel && <p className="text-xs text-slate-400">{node.subLabel}</p>}
                    </div>

                    {node.metadata && (
                      <div className="text-[11px] font-mono text-slate-400 pt-2 border-t border-slate-800/80">
                        {node.metadata}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Node Inspector */}
          <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-[#3B82F6]" />
              <span>Node Inspector</span>
            </h3>

            {selectedNode ? (
              <div className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#3B82F6]">
                    {selectedNode.type}
                  </span>
                  <h4 className="text-base font-bold text-white">{selectedNode.label}</h4>
                  {selectedNode.subLabel && <p className="text-xs text-slate-400">{selectedNode.subLabel}</p>}
                </div>

                {selectedNode.metadata && (
                  <div className="text-xs font-mono text-slate-300 p-2.5 rounded-lg border border-slate-800 bg-slate-900">
                    {selectedNode.metadata}
                  </div>
                )}

                {/* Interactive Toggles for Milestones or Projects */}
                {selectedNode.type === "milestone" && (
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleToggleMilestone(selectedNode.label)}
                      className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                        selectedNode.status === "completed"
                          ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                          : "bg-emerald-600 hover:bg-emerald-500 text-white"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{selectedNode.status === "completed" ? "Mark Milestone Incomplete" : "Mark Milestone Complete"}</span>
                    </button>
                  </div>
                )}

                {selectedNode.type === "project" && (
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleToggleProject(selectedNode.label)}
                      className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                        selectedNode.status === "completed"
                          ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                          : "bg-emerald-600 hover:bg-emerald-500 text-white"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{selectedNode.status === "completed" ? "Mark Project Incomplete" : "Mark Project Complete"}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Select any node on the left to inspect its details and update status.</p>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Personalized Next Best Actions */}
      {activeTab === "actions" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">Personalized Next Best Actions</h2>
                <p className="text-xs text-slate-400 mt-1">
                  High-impact recommendations tailored to your weekly study budget ({profile.identity.weeklyHoursAvailable} hrs/wk) and skill gaps.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/30 text-xs font-medium text-[#3B82F6] font-mono">
                {nextActions.filter((a) => a.completed).length} / {nextActions.length} Completed
              </span>
            </div>

            <div className="space-y-3">
              {nextActions.map((action) => {
                const isCompleted = action.completed;
                return (
                  <div
                    key={action.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isCompleted
                        ? "border-emerald-500/30 bg-emerald-500/5 opacity-80"
                        : "border-slate-800 bg-[#0B1221]"
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleAction(action.id, isCompleted)}
                        aria-label={isCompleted ? "Mark action uncompleted" : "Mark action completed"}
                        className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          isCompleted
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : "border-slate-700 bg-slate-800 hover:border-slate-500 text-transparent"
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                              action.priority === "high"
                                ? "bg-rose-500/20 text-rose-300"
                                : action.priority === "medium"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-blue-500/20 text-blue-300"
                            }`}
                          >
                            {action.priority} priority
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                            {action.category}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>~{action.estimatedHours} hrs</span>
                          </span>
                        </div>
                        <h4 className={`text-sm font-bold ${isCompleted ? "line-through text-slate-400" : "text-white"}`}>
                          {action.title}
                        </h4>
                        <p className="text-xs text-slate-400">{action.reason}</p>
                        <div className="text-[11px] text-slate-500 pt-1">
                          <span className="font-medium text-slate-400">Criteria:</span> {action.completionCriteria}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleAction(action.id, isCompleted)}
                      className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                        isCompleted
                          ? "border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300"
                          : "bg-[#3B82F6] hover:bg-[#2563EB] text-white"
                      }`}
                    >
                      {isCompleted ? "Mark Pending" : "Mark Complete"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
