import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, ExternalLink, GraduationCap, RefreshCw, Search, Sparkles, X } from "lucide-react";
import { CAREER_CATALOG, getCareerTrackById } from "../data/careerCatalog.ts";
import { CURATED_LEARNING_CATALOG, type CatalogResourceKind } from "../data/learningCatalog.ts";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { checkOutputStaleness, formatAcademicYearLabel } from "../domain/profileSync.ts";
import { AiProvenanceBanner, CuratedResourceList } from "./AiProvenanceBanner.tsx";

export function LearnUpskillView() {
  const {
    profile,
    authoritativeTargetCareerId,
    authoritativeTargetCareerTitle,
    setTargetCareer,
    selectedLearnCareerId,
    setSelectedLearnCareerId,
    learningPlanLoading,
    learningPlanError,
    generateLearningPlan,
    cancelAiRequest,
    startOnboarding,
  } = useCareerOS();

  const [catalogSearch, setCatalogSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | CatalogResourceKind>("all");

  const selectedTrack =
    getCareerTrackById(selectedLearnCareerId) ?? CAREER_CATALOG[0];
  const cachedPlan = profile.discoveryOutputs.learningPlans?.[selectedTrack.id];
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);
  const planStaleness = checkOutputStaleness(cachedPlan?.generationContext, profile, {
    expectedCareerId: selectedTrack.id,
  });
  const isAuthoritativeTarget = selectedTrack.id === authoritativeTargetCareerId;

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return CURATED_LEARNING_CATALOG.filter((entry) => {
      if (kindFilter !== "all" && entry.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.provider.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.skillTags.some((t) => t.includes(q)) ||
        entry.careerIds.some((c) => c.includes(q))
      );
    });
  }, [catalogSearch, kindFilter]);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-5">
        <div className="space-y-1 border-b border-slate-800/80 pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="text-[#8B5CF6] font-medium">Module 3 · Learn &amp; Upskill</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200 font-medium">{academicYearLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {CURATED_LEARNING_CATALOG.length} Curated Entries
            </span>
            {isAuthoritativeTarget && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#3B82F6] font-medium">Active Target</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Structured Learning Plan &amp; Curated Catalog
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Build a weekly-hour-paced study plan anchored exclusively to official documentation,
            free courses, and student opportunities from the CareerOS curated catalog.
          </p>
        </div>

        {!profile.moduleProgress.discoverCompleted ? (
          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-300">
              Complete the 4-step student onboarding to generate a personalized learning plan. You
              can still browse the curated catalog below.
            </p>
            <button
              type="button"
              onClick={startOnboarding}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-medium text-white cursor-pointer"
            >
              Start Onboarding
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1 max-w-md space-y-1.5">
              <label htmlFor="learnCareerSelect" className="block text-xs font-medium text-slate-300">
                Target Career Track
              </label>
              <select
                id="learnCareerSelect"
                value={selectedTrack.id}
                disabled={learningPlanLoading}
                onChange={(e) => setSelectedLearnCareerId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#080E1A] px-3.5 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none disabled:opacity-60"
              >
                {CAREER_CATALOG.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.title}
                    {profile.careerState.targetCareerId === track.id ? " (Pinned Target)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => generateLearningPlan(selectedTrack.id)}
                disabled={learningPlanLoading}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${learningPlanLoading ? "animate-spin" : ""}`} />
                <span>
                  {learningPlanLoading
                    ? "Building Plan..."
                    : cachedPlan
                      ? "Refresh Learning Plan"
                      : "Generate Learning Plan"}
                </span>
              </button>
              {learningPlanLoading && (
                <button
                  type="button"
                  onClick={() => cancelAiRequest("learn-plan")}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-slate-800 text-sm font-medium text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          </div>
        )}

        {profile.moduleProgress.discoverCompleted && !isAuthoritativeTarget && (
          <div className="rounded-lg border border-slate-700/80 bg-[#080E1A] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <span>
              Viewing <strong className="text-white">{selectedTrack.title}</strong>. Active workspace target is{" "}
              <strong className="text-[#60A5FA]">{authoritativeTargetCareerTitle}</strong>.
            </span>
            <button
              type="button"
              onClick={() => void setTargetCareer(selectedTrack.id)}
              className="px-3 py-1.5 rounded-md bg-[#3B82F6]/20 border border-[#3B82F6]/40 hover:bg-[#3B82F6]/30 text-white font-medium cursor-pointer"
            >
              Set as Active Target
            </button>
          </div>
        )}
      </section>

      {learningPlanError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-rose-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-rose-100">
                Learning Plan Generation Failed
              </h2>
              <p className="text-sm text-rose-200/90">{learningPlanError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => generateLearningPlan(selectedTrack.id)}
            disabled={learningPlanLoading}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {learningPlanLoading && (
        <section aria-label="Building learning plan" className="space-y-4">
          <div className="rounded-xl border border-[#3B82F6]/35 bg-[#111B2E] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-[#3B82F6] animate-spin shrink-0" />
              <span>Building structured weekly learning modules for {selectedTrack.title}...</span>
            </div>
            <button
              type="button"
              onClick={() => cancelAiRequest("learn-plan")}
              className="px-3 py-1 rounded-md border border-slate-700 bg-[#080E1A] hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-3 animate-pulse"
            >
              <div className="h-5 w-48 bg-slate-800 rounded" />
              <div className="h-4 w-full max-w-xl bg-slate-800/70 rounded" />
              <div className="h-20 w-full bg-slate-800/50 rounded-lg" />
            </div>
          ))}
        </section>
      )}

      {profile.moduleProgress.discoverCompleted &&
        !learningPlanLoading &&
        !cachedPlan &&
        !learningPlanError && (
          <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 text-center space-y-4">
            <Sparkles className="w-6 h-6 text-[#8B5CF6] mx-auto" />
            <h2 className="text-lg font-semibold text-white">
              No Learning Plan Saved for {selectedTrack.title} Yet
            </h2>
            <p className="text-sm text-slate-400 max-w-lg mx-auto">
              Generate a personalized study plan with weekly modules, hands-on checkpoints, and
              curated learning catalog links.
            </p>
            <button
              type="button"
              onClick={() => generateLearningPlan(selectedTrack.id)}
              disabled={learningPlanLoading}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white cursor-pointer"
            >
              <span>Generate Learning Plan</span>
            </button>
          </section>
        )}

      {cachedPlan && !learningPlanLoading && (
        <div className="space-y-5">
          {planStaleness.isStale && (
            <div
              role="status"
              className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {planStaleness.reason ||
                    "Your profile changed since this learning plan was generated."}
                </span>
              </div>
              <button
                type="button"
                onClick={() => generateLearningPlan(selectedTrack.id)}
                disabled={learningPlanLoading}
                className="px-3 py-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 hover:bg-amber-500/30 font-medium text-white cursor-pointer disabled:opacity-50"
              >
                Regenerate Plan
              </button>
            </div>
          )}

          <AiProvenanceBanner
            aiMeta={cachedPlan.aiMeta}
            onRetry={() => generateLearningPlan(selectedTrack.id)}
            loading={learningPlanLoading}
          />

          <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#3B82F6]">
              <GraduationCap className="w-4 h-4" />
              <span>
                Study Plan ({cachedPlan.weeklyHoursBudget} hrs/wk budget)
              </span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{cachedPlan.planSummary}</p>
          </section>

          <div className="space-y-4">
            {cachedPlan.modules.map((mod) => (
              <article
                key={mod.moduleNumber}
                className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <div className="text-xs font-mono text-[#8B5CF6]">
                      Module 0{mod.moduleNumber} · {mod.targetSkill}
                    </div>
                    <h2 className="text-lg font-bold text-white">{mod.title}</h2>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-300">
                    ~{mod.estimatedHours} hrs total
                  </span>
                </div>

                <ul className="space-y-1.5 text-sm text-slate-300">
                  {mod.activities.map((act, i) => (
                    <li key={i}>• {act}</li>
                  ))}
                </ul>

                <div className="rounded-lg border border-slate-800 bg-[#080E1A] px-4 py-3 text-xs">
                  <span className="font-semibold text-emerald-400">Checkpoint: </span>
                  <span className="text-slate-200">{mod.checkpoint}</span>
                </div>

                <CuratedResourceList
                  title="Selected Catalog Resources"
                  resources={mod.resolvedResources}
                  noVerifiedMatch={mod.noVerifiedMatch}
                  noMatchNotice="No curated catalog resource matched this specific module yet."
                />
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Curated Catalog Browser */}
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#3B82F6]">
              <BookOpen className="w-4 h-4" />
              <span>Centralized Catalog</span>
            </div>
            <h2 className="text-lg font-bold text-white">
              Browse Curated Resources &amp; Student Opportunities
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "learning-resource", "opportunity"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  kindFilter === k
                    ? "bg-[#3B82F6] text-white"
                    : "border border-slate-800 bg-[#080E1A] text-slate-400 hover:text-white"
                }`}
              >
                {k === "all"
                  ? "All"
                  : k === "learning-resource"
                    ? "Learning Resources"
                    : "Opportunities"}
              </button>
            ))}
          </div>
        </div>

        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder="Search by topic, provider, or skill tag..."
            aria-label="Search curated learning and opportunity catalog"
            className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#080E1A] pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        {filteredCatalog.length === 0 ? (
          <p className="text-sm text-slate-400">
            No curated catalog entry matches your current search filter.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCatalog.map((entry) => (
              <a
                key={entry.id}
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-lg border border-slate-800 bg-[#080E1A] hover:border-[#3B82F6]/60 p-4 flex flex-col justify-between gap-2 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-white group-hover:text-[#3B82F6]">
                      {entry.title}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#3B82F6] shrink-0 mt-0.5" />
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{entry.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 pt-1">
                  <span className="text-slate-200 font-medium">{entry.provider}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.kind === "opportunity" ? "Opportunity" : "Learning"}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400 capitalize">{entry.cost}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-500">{entry.id}</span>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
