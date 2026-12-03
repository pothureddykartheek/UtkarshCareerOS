import { useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Code2,
  Compass,
  FolderGit2,
  GraduationCap,
  Info,
  Layers,
  Pin,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { useCareerOS } from "../../context/CareerOSContext.tsx";
import { CAREER_DOMAIN_LABELS, getCareerTrackById } from "../../data/careerCatalog.ts";
import {
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../../domain/careerIntelligence.ts";
import {
  checkOutputStaleness,
  formatAcademicYearLabel,
} from "../../domain/profileSync.ts";
import { AiProvenanceBanner } from "../AiProvenanceBanner.tsx";

const DSA_TOPICS = [
  { id: "arrays", title: "Arrays & Two Pointers", difficulty: "Starter", problemsCount: 15 },
  { id: "hashing", title: "Hashing & HashMaps", difficulty: "Starter", problemsCount: 12 },
  { id: "linked-lists", title: "Linked Lists & Pointers", difficulty: "Intermediate", problemsCount: 10 },
  { id: "trees-graphs", title: "Binary Trees & Graph Traversals", difficulty: "Core", problemsCount: 20 },
  { id: "dynamic-prog", title: "Dynamic Programming Patterns", difficulty: "Advanced", problemsCount: 18 },
];

export function UndergraduateDashboard() {
  const {
    profile,
    saveProfile,
    targetCareerTitle,
    authoritativeTargetCareerTitle,
    recommendationsLoading,
    recommendationsError,
    generateRecommendations,
    cancelAiRequest,
    pinTargetCareer,
  } = useCareerOS();

  const [activeTab, setActiveTab] = useState<"matches" | "dsa" | "projects" | "placement">("matches");
  const readiness = computeCareerReadinessScore(profile);
  const actions = generateNextBestActions(profile);
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);

  const {
    recommendations,
    recommendationAiMeta,
    recommendationMeta,
    profileDirtySinceLastRecommend,
  } = profile.discoveryOutputs;

  const recStaleness = checkOutputStaleness(recommendationMeta, profile, {
    fallbackDirty: profileDirtySinceLastRecommend,
    fallbackReason: "Profile updated since last analysis. Click Refresh Matches to update.",
  });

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

  async function handleToggleProject(title: string) {
    const existing = new Set(profile.discoveryOutputs.completedProjectTitles || []);
    if (existing.has(title)) {
      existing.delete(title);
    } else {
      existing.add(title);
    }
    await saveProfile({
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        completedProjectTitles: Array.from(existing),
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
              <span>Undergraduate Engineering & Tech Launchpad</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Career Matches & Placement Preparation
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Target role:{" "}
              <span className="text-slate-200 font-medium">
                {authoritativeTargetCareerTitle}
              </span>
              {!targetCareerTitle && recommendations.length > 0 ? " (Auto-matched)" : ""} ·{" "}
              {profile.identity.degreeProgram} ({profile.identity.branch}) ·{" "}
              <span className="text-slate-200 font-medium">{academicYearLabel}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => generateRecommendations()}
              disabled={recommendationsLoading}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${recommendationsLoading ? "animate-spin" : ""}`} />
              <span>{recommendationsLoading ? "Analyzing..." : "Refresh Matches"}</span>
            </button>
            {recommendationsLoading && (
              <button
                type="button"
                onClick={() => cancelAiRequest("recommend")}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#0B1221] hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            )}
            <div className="px-4 py-2 rounded-xl border border-slate-800 bg-[#0B1221] text-right">
              <div className="text-[11px] text-slate-400">Readiness</div>
              <div className="text-xl font-mono tabular-nums font-bold text-[#3B82F6]">
                {readiness.overallScore}/100
              </div>
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 pt-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab("matches")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "matches"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            AI Career Matches ({recommendations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("dsa")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "dsa"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            DSA Preparation Tracker
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("projects")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "projects"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Practical Projects & Hackathons
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("placement")}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "placement"
                ? "bg-[#3B82F6] text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800/60"
            }`}
          >
            Internship & Placement Readiness
          </button>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === "matches" && (
            <div className="space-y-4">
              {recommendationsError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl border border-rose-500/35 bg-rose-950/30 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{recommendationsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateRecommendations()}
                    disabled={recommendationsLoading}
                    className="px-3 py-1.5 rounded-lg border border-rose-400/35 bg-rose-500/20 hover:bg-rose-500/30 text-white font-medium cursor-pointer disabled:opacity-50"
                  >
                    Retry AI Match
                  </button>
                </div>
              )}

              {recommendationAiMeta && (
                <AiProvenanceBanner
                  aiMeta={recommendationAiMeta}
                  onRetry={() => generateRecommendations()}
                  loading={recommendationsLoading}
                />
              )}

              {recStaleness.isStale && (
                <div
                  role="status"
                  className="p-3.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      {recStaleness.reason ||
                        "Profile updated since last analysis. Click Refresh Matches to update."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateRecommendations()}
                    disabled={recommendationsLoading}
                    className="px-3 py-1 rounded-md border border-amber-400/40 bg-amber-500/20 hover:bg-amber-500/30 font-medium text-white disabled:opacity-50 cursor-pointer"
                  >
                    {recommendationsLoading ? "Analyzing..." : "Refresh Matches"}
                  </button>
                </div>
              )}

              {recommendationsLoading && (
                <div
                  aria-label="Analyzing career matches"
                  className="space-y-4"
                >
                  <div className="p-4 rounded-xl border border-[#3B82F6]/35 bg-[#111B2E] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
                    <div className="flex items-center gap-2.5">
                      <RefreshCw className="w-4 h-4 text-[#3B82F6] animate-spin shrink-0" />
                      <span>Analyzing your profile across multi-sector career tracks...</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => cancelAiRequest("recommend")}
                      className="px-3 py-1 rounded-md border border-slate-700 bg-[#0B1221] hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  {[1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-[#111B2E] p-5 space-y-3 animate-pulse"
                    >
                      <div className="h-5 w-48 bg-slate-800 rounded" />
                      <div className="h-4 w-full bg-slate-800/70 rounded" />
                      <div className="h-16 w-full bg-slate-800/50 rounded-lg" />
                    </div>
                  ))}
                </div>
              )}

              {!recommendationsLoading && recommendations.length === 0 ? (
                <div className="p-8 rounded-xl border border-slate-800 bg-[#111B2E] text-center space-y-3">
                  <p className="text-sm text-slate-300">No career recommendations loaded yet.</p>
                  <button
                    type="button"
                    onClick={() => generateRecommendations()}
                    disabled={recommendationsLoading}
                    className="px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-xs font-medium text-white cursor-pointer"
                  >
                    Generate Recommendations
                  </button>
                </div>
              ) : !recommendationsLoading ? (
                <div className="space-y-4">
                  {recommendations.map((rec) => {
                    const track = getCareerTrackById(rec.careerId);
                    const isPinned = profile.careerState.targetCareerId === rec.careerId;
                    return (
                      <div
                        key={rec.careerId}
                        className={`rounded-xl border p-5 space-y-4 transition-all ${
                          isPinned
                            ? "border-[#3B82F6] bg-[#111B2E] shadow-lg shadow-[#3B82F6]/5"
                            : "border-slate-800 bg-[#111B2E]"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono uppercase text-[#8B5CF6]">
                                {track?.domain ? CAREER_DOMAIN_LABELS[track.domain] : "Engineering"}
                              </span>
                              {isPinned && (
                                <span className="text-[10px] font-medium bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded">
                                  Primary Target
                                </span>
                              )}
                            </div>
                            <h3 className="text-lg font-bold text-white">{track?.title || rec.careerId}</h3>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <div className="text-[10px] text-slate-400">Match Score</div>
                              <div className="text-xl font-mono tabular-nums font-bold text-[#3B82F6]">
                                {rec.matchScore}%
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => pinTargetCareer(rec.careerId)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                isPinned
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                              }`}
                            >
                              {isPinned ? "Target Pinned" : "Pin Target"}
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{rec.fitSummary}</p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="p-3 rounded-lg border border-slate-800 bg-[#0B1221] space-y-1">
                            <span className="text-[11px] font-semibold text-emerald-400">Why this fits you</span>
                            <ul className="space-y-1 text-slate-300 text-[11px]">
                              {rec.whyItFits.map((w, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-emerald-400">·</span>
                                  <span>{w}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="p-3 rounded-lg border border-slate-800 bg-[#0B1221] space-y-1">
                            <span className="text-[11px] font-semibold text-amber-400">Honest watch-outs</span>
                            <ul className="space-y-1 text-slate-300 text-[11px]">
                              {rec.watchOuts.map((w, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-amber-400">·</span>
                                  <span>{w}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="p-3 rounded-lg border border-slate-800 bg-[#0B1221] text-xs space-y-0.5">
                          <span className="text-[11px] font-semibold text-[#3B82F6]">
                            {academicYearLabel} Learning Focus:
                          </span>
                          <p className="text-slate-300">{rec.firstYearFocus}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )}

          {activeTab === "dsa" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">DSA Preparation Roadmap</h2>
              <p className="text-xs text-slate-400">
                Foundational problem-solving patterns required for technical interviews and online assessments.
              </p>

              <div className="space-y-3">
                {DSA_TOPICS.map((topic) => (
                  <div
                    key={topic.id}
                    className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-[#3B82F6]" />
                        <h3 className="text-sm font-bold text-white">{topic.title}</h3>
                      </div>
                      <div className="text-xs text-slate-400">
                        {topic.difficulty} · Benchmark target: {topic.problemsCount} practice problems
                      </div>
                    </div>
                    <span className="text-xs font-mono px-3 py-1 rounded bg-slate-800 text-slate-300">
                      Curated Patterns
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "projects" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Practical Project Deliverables</h2>
              <p className="text-xs text-slate-400">
                High-signal hands-on applications demonstrating verified technical competence to recruiters.
              </p>

              <div className="space-y-3">
                {[
                  "Personal Portfolio & Interactive Study Tracker",
                  "Full-Stack Express + PostgreSQL CRUD Application",
                  "Real-Time Chat or Collaborative Workspace with WebSockets",
                  "AI Document Search Engine with Embedding Similarity",
                ].map((projTitle, idx) => {
                  const isDone = profile.discoveryOutputs.completedProjectTitles?.includes(projTitle);
                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-4 transition-all ${
                        isDone ? "border-emerald-500/30 bg-emerald-500/5" : "border-slate-800 bg-[#0B1221]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleProject(projTitle)}
                          aria-label="Toggle project"
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                            isDone ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-700 bg-slate-800 text-transparent"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <span className={`text-sm font-medium ${isDone ? "line-through text-slate-400" : "text-white"}`}>
                          {projTitle}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">
                        {isDone ? "Completed" : "In Queue"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "placement" && (
            <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">Internship & Placement Readiness Checklist</h2>
              <p className="text-xs text-slate-400">
                Core prerequisites for summer internship recruitment cycles.
              </p>

              <div className="space-y-3">
                {[
                  { label: "1-Page ATS-Optimized Technical Resume", desc: "Clean LaTeX or Markdown format with GitHub links." },
                  { label: "Active GitHub Profile with 2+ Clean Readmes", desc: "Clear architecture diagrams and deployed demo links." },
                  { label: "50+ LeetCode / Coding Practice Problems", desc: "Comfort with Arrays, HashMaps, Two Pointers, and Trees." },
                  { label: "1 Hackathon or Collaborative Team Experience", desc: "Experience building with Git branches, PRs, and team pacing." },
                ].map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] space-y-1">
                    <div className="text-sm font-bold text-white">{item.label}</div>
                    <p className="text-xs text-slate-400">{item.desc}</p>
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
              <span>Placement Readiness</span>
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
