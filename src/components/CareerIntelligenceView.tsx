import { useState, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Cpu,
  FileText,
  HelpCircle,
  Layers,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  X,
  Zap,
} from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import {
  buildConnectedCareerGraph,
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../domain/careerIntelligence.ts";
import { CAREER_CATALOG, getCareerTrackById } from "../data/careerCatalog.ts";
import { checkOutputStaleness, formatAcademicYearLabel } from "../domain/profileSync.ts";
import { AiProviderStatusBadge } from "./AiProvenanceBanner.tsx";

export function CareerIntelligenceView() {
  const {
    profile,
    saveProfile,
    setActiveView,
    setTargetCareer,
    authoritativeTargetCareerId,
    authoritativeTargetCareerTitle,
    aiStatus,
    aiStatusLoading,
    refreshAiStatus,
    multiAgentRun,
    multiAgentLoading,
    multiAgentError,
    multiAgentAllFailed,
    runMultiAgentAssessment,
    cancelAiRequest,
  } = useCareerOS();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "graph" | "actions" | "multi-agent">("overview");

  const graphData = useMemo(() => buildConnectedCareerGraph(profile), [profile]);
  const readinessReport = useMemo(() => computeCareerReadinessScore(profile), [profile]);
  const nextActions = useMemo(() => generateNextBestActions(profile), [profile]);

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return graphData.nodes[0];
    return graphData.nodes.find((n) => n.id === selectedNodeId) ?? graphData.nodes[0];
  }, [graphData, selectedNodeId]);

  const targetCareer = getCareerTrackById(authoritativeTargetCareerId) ?? CAREER_CATALOG[0];
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);
  const assessmentStaleness = checkOutputStaleness(multiAgentRun?.generationContext, profile, {
    expectedCareerId: authoritativeTargetCareerId,
    requireTargetMatch: true,
    requireProfileVersionMatch: true,
  });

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
              Deterministic progress modeling linking your skills, roadmap milestones, learning activities, and projects around <span className="text-white font-medium">{authoritativeTargetCareerTitle}</span> ({academicYearLabel}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex flex-col items-end px-4 py-3 rounded-xl border border-slate-800 bg-[#0B1221]">
              <span className="text-xs text-slate-400">Readiness Score</span>
              <span className="text-2xl font-mono tabular-nums font-bold text-[#3B82F6]">
                {readinessReport.overallScore}/100
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab("multi-agent");
                void runMultiAgentAssessment();
              }}
              disabled={multiAgentLoading}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#176B50] hover:bg-emerald-700 disabled:opacity-60 text-sm font-medium text-white transition-colors cursor-pointer shadow-lg shadow-[#176B50]/20"
            >
              <RefreshCw className={`w-4 h-4 ${multiAgentLoading ? "animate-spin" : ""}`} />
              <span>{multiAgentLoading ? "Running 7 Agents..." : "Run 7-Agent AI Assessment"}</span>
            </button>
            {multiAgentLoading && (
              <button
                type="button"
                onClick={() => cancelAiRequest("assessment")}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#0B1221] hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            )}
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

        {/* Backend AI Provider Status Strip */}
        <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-3">
          <AiProviderStatusBadge
            snapshot={aiStatus?.snapshot}
            loading={aiStatusLoading}
            onRefresh={() => void refreshAiStatus(true)}
          />
          {multiAgentRun?.aiSummary && (
            <span className="text-xs text-slate-400">
              Latest Assessment:{" "}
              <strong className="text-slate-200">
                {multiAgentRun.aiSummary.aiGeneratedCount}/{multiAgentRun.aiSummary.totalAgents} AI-generated
              </strong>
            </span>
          )}
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-4 border-t border-slate-800/80 pt-4">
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
          <button
            type="button"
            onClick={() => setActiveTab("multi-agent")}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-2 ${
              activeTab === "multi-agent"
                ? "bg-[#176B50] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            <span>Multi-Agent AI Assessment</span>
            {multiAgentRun && assessmentStaleness.isStale && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[10px] font-semibold">
                Outdated
              </span>
            )}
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
                    await setTargetCareer(e.target.value);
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
      {/* Tab 4: Multi-Agent AI Assessment */}
      {activeTab === "multi-agent" && (
        <div className="space-y-6">
          {multiAgentError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-rose-200">
                    AI Assessment Could Not Be Completed
                  </h3>
                  <p className="text-xs text-rose-200/85 leading-relaxed">{multiAgentError}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void runMultiAgentAssessment()}
                  disabled={multiAgentLoading}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#176B50] hover:bg-emerald-700 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${multiAgentLoading ? "animate-spin" : ""}`} />
                  <span>Retry AI Assessment</span>
                </button>
                {multiAgentAllFailed && (
                  <button
                    type="button"
                    onClick={() => void runMultiAgentAssessment({ allowFallback: true })}
                    disabled={multiAgentLoading}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-medium text-amber-100 cursor-pointer disabled:opacity-50"
                  >
                    <span>Load Rule-Based Fallback Preview (Not AI-Generated)</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {!multiAgentRun && !multiAgentLoading && !multiAgentError && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-xl bg-[#176B50]/15 border border-[#176B50]/40 flex items-center justify-center text-emerald-400">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-xl mx-auto">
                <h2 className="text-lg font-bold text-white">
                  7-Agent Multi-Stage Career Intelligence Assessment
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Executes Profile Analyst, Career Strategist, Roadmap Architect, Skill Coach, Opportunity Scout, Professional Identity Coach, and Action Planner against live server AI models with strict schema validation and honest fallback reporting.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runMultiAgentAssessment()}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#176B50] hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Run 7-Agent AI Assessment</span>
              </button>
            </div>
          )}

          {multiAgentLoading && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 space-y-4 text-center">
              <RefreshCw className="w-6 h-6 text-emerald-400 animate-spin mx-auto" />
              <div className="text-sm font-semibold text-white">
                Executing 7 Specialist AI Agents Across 6 Orchestration Stages...
              </div>
              <p className="text-xs text-slate-400">
                Validating structured JSON outputs and upstream-to-downstream context.
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => cancelAiRequest("assessment")}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 bg-[#0B1221] hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Assessment</span>
                </button>
              </div>
            </div>
          )}

          {multiAgentRun && !multiAgentLoading && (
            <div className="space-y-6">
              {(() => {
                const summary =
                  multiAgentRun.aiSummary ?? multiAgentRun.consolidatedReport?.aiSummary;
                const report = multiAgentRun.consolidatedReport;
                const agentEntries = Object.values(multiAgentRun.stages).flatMap((st) =>
                  Object.values(st.agents)
                );

                return (
                  <>
                    {assessmentStaleness.isStale && (
                      <div
                        role="status"
                        className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            {assessmentStaleness.reason ||
                              "Student profile or active target career changed since this 7-agent assessment ran."}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void runMultiAgentAssessment()}
                          disabled={multiAgentLoading}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/40 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Re-run 7-Agent Assessment</span>
                        </button>
                      </div>
                    )}

                    {/* Assessment Provenance Banner */}
                    {summary && (
                      <div
                        className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
                          summary.completionStatus === "full-ai"
                            ? "border-emerald-500/35 bg-emerald-950/20 text-emerald-200"
                            : summary.completionStatus === "partial-ai"
                              ? "border-amber-500/35 bg-amber-950/25 text-amber-200"
                              : "border-rose-500/35 bg-rose-950/25 text-rose-200"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="font-bold">
                            {summary.completionStatus === "full-ai"
                              ? "Verified Full AI Assessment (7/7 Agents AI-Generated)"
                              : summary.completionStatus === "partial-ai"
                                ? `Partial AI Assessment (${summary.aiGeneratedCount}/7 AI-Generated, ${summary.fallbackCount} Fallback)`
                                : "Rule-Based Fallback Output Active (0/7 AI-Generated — Not AI)"}
                          </div>
                          <div className="text-[11px] opacity-90">
                            Providers: {summary.providersUsed.join(", ") || "none"} · Models:{" "}
                            {summary.modelsUsed.join(", ") || "rule-based-fallback"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void runMultiAgentAssessment()}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Re-run Assessment</span>
                        </button>
                      </div>
                    )}

                    {/* Consolidated Warnings */}
                    {report && report.warnings.length > 0 && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 space-y-2 text-xs">
                        <div className="font-semibold text-amber-200">
                          Execution &amp; Fallback Notices
                        </div>
                        <ul className="space-y-1 text-amber-200/85 list-disc pl-4">
                          {report.warnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 7 Specialist Agents Provenance Cards */}
                    <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
                      <h3 className="text-base font-bold text-white">
                        Specialist Agent Execution Trace (7 Agents)
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {agentEntries.map((env) => {
                          const isAi = Boolean(env.aiMeta?.isAiGenerated);
                          return (
                            <div
                              key={env.agentId}
                              className="rounded-xl border border-slate-800 bg-[#0B1221] p-4 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-white">
                                  {env.agentId}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                                    isAi
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : "bg-amber-500/20 text-amber-300"
                                  }`}
                                >
                                  {isAi ? "AI-Generated" : "Fallback (Not AI)"}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Provider: <span className="text-slate-200">{env.aiMeta?.source ?? "unknown"}</span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Model:{" "}
                                <span className="font-mono text-slate-200">
                                  {env.aiMeta?.modelUsed ?? "rule-based-fallback"}
                                </span>
                              </div>
                              {typeof env.durationMs === "number" && (
                                <div className="text-[11px] text-slate-500 font-mono">
                                  Duration: {env.durationMs}ms
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Consolidated Report Highlights */}
                    {report && (
                      <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
                        <h3 className="text-base font-bold text-white">
                          Consolidated Intelligence Summary (17 Report Sections)
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {report.sections[1]?.content}
                        </p>
                        {Array.isArray(report.sections[4]?.recommendations) &&
                          report.sections[4].recommendations.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                              {report.sections[4].recommendations.map((rec: any) => (
                                <div
                                  key={rec.careerId}
                                  className="p-3.5 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1 text-xs"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-white">{rec.title}</span>
                                    <span className="font-mono text-emerald-400">
                                      {rec.matchScore}%
                                    </span>
                                  </div>
                                  <p className="text-slate-400 leading-relaxed">
                                    {rec.fitExplanation}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        {(() => {
                          const allOpps = [
                            ...(report.sections[12]?.opportunities ?? []),
                            ...(report.sections[13]?.scholarships ?? []),
                          ];
                          if (allOpps.length === 0) return null;
                          return (
                            <div className="pt-3 border-t border-slate-800/80 space-y-2">
                              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                Opportunity Scout Matches ({allOpps.length})
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {allOpps.map((opp: any) => (
                                  <div
                                    key={opp.id}
                                    className="p-3 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1 text-xs"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-white">{opp.name}</span>
                                      <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                                          opp.verificationStatus === "verified"
                                            ? "bg-emerald-500/20 text-emerald-300"
                                            : opp.verificationStatus === "unverified"
                                              ? "bg-amber-500/20 text-amber-300"
                                              : "bg-purple-500/20 text-purple-200"
                                        }`}
                                      >
                                        {opp.verificationStatus === "verified"
                                          ? "Verified"
                                          : opp.verificationStatus === "unverified"
                                            ? "Unverified"
                                            : "Sample"}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      Organizer: {opp.organizer ?? "Not confirmed"} · Deadline:{" "}
                                      {opp.deadline ?? "Not confirmed"}
                                    </div>
                                    {opp.lastVerifiedDate && (
                                      <div className="text-[11px] text-slate-500 font-mono">
                                        Last verified: {opp.lastVerifiedDate}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
