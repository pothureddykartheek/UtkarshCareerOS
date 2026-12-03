import { AlertTriangle, CheckCircle2, Compass, RefreshCw, Sparkles, Target, X } from "lucide-react";
import { CAREER_CATALOG, CAREER_DOMAIN_LABELS, getCareerTrackById } from "../data/careerCatalog.ts";
import type { SkillGapItem, SkillGapStatus } from "../domain/types.ts";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { checkOutputStaleness, formatAcademicYearLabel } from "../domain/profileSync.ts";
import { AiProvenanceBanner, CuratedResourceList } from "./AiProvenanceBanner.tsx";

const STATUS_SECTIONS: {
  status: SkillGapStatus;
  title: string;
  description: string;
  accentClass: string;
}[] = [
  {
    status: "foundation-met",
    title: "Foundation Met",
    description: "Areas where your current baseline already gives you a solid start.",
    accentClass: "text-emerald-400",
  },
  {
    status: "priority-next",
    title: "Priority Next",
    description: "Core prerequisites to build next based on your selected career and time budget.",
    accentClass: "text-amber-400",
  },
  {
    status: "long-term-stretch",
    title: "Long-Term Stretch",
    description: "Advanced capabilities to grow into once your foundations are steady.",
    accentClass: "text-[#8B5CF6]",
  },
];

export function SkillGapsView() {
  const {
    profile,
    authoritativeTargetCareerId,
    authoritativeTargetCareerTitle,
    setTargetCareer,
    selectedSkillGapCareerId,
    setSelectedSkillGapCareerId,
    skillGapLoading,
    skillGapError,
    runSkillGapAnalysis,
    cancelAiRequest,
    startOnboarding,
  } = useCareerOS();

  const selectedTrack =
    getCareerTrackById(selectedSkillGapCareerId) ?? CAREER_CATALOG[0];
  const cachedReport =
    profile.discoveryOutputs.skillGapAnalyses[selectedTrack.id];
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);
  const gapStaleness = checkOutputStaleness(cachedReport?.generationContext, profile, {
    expectedCareerId: selectedTrack.id,
  });
  const isAuthoritativeTarget = selectedTrack.id === authoritativeTargetCareerId;

  if (!profile.moduleProgress.discoverCompleted) {
    return (
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 sm:p-10 space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-[#8B5CF6]">
          <Target className="w-4 h-4" />
          <span>Skill Gap Diagnostics</span>
        </div>
        <h1 className="text-2xl font-bold text-white">
          Complete Your Baseline Profile First
        </h1>
        <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
          Skill-gap diagnostics compare your current skill comfort levels and academic context
          against your chosen career track. Complete the 4-step onboarding to unlock personalized
          analysis.
        </p>
        <button
          type="button"
          onClick={startOnboarding}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-sm font-medium text-white cursor-pointer"
        >
          Start 4-Step Discovery
        </button>
      </section>
    );
  }

  const groupedItems: Record<SkillGapStatus, SkillGapItem[]> = {
    "foundation-met": [],
    "priority-next": [],
    "long-term-stretch": [],
  };

  if (cachedReport) {
    for (const item of cachedReport.items) {
      groupedItems[item.status].push(item);
    }
  }

  return (
    <div className="space-y-6">
      {/* Selector & Run Action Header */}
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-[#8B5CF6] font-medium">Skill Gap Diagnostics</span>
              <span aria-hidden="true">·</span>
              <span>{CAREER_DOMAIN_LABELS[selectedTrack.domain]}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-medium">{academicYearLabel}</span>
              {isAuthoritativeTarget && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#3B82F6] font-medium">
                    {profile.careerState.targetCareerId === selectedTrack.id
                      ? "Pinned Target Career"
                      : "Active Target Career"}
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Readiness Check: {selectedTrack.title}
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Compare your self-reported baseline skills against this track to see what is already
              met, what to tackle next, and what can wait.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="flex-1 max-w-md space-y-1.5">
            <label htmlFor="skillGapCareerSelect" className="block text-xs font-medium text-slate-300">
              Select Career Track to Diagnose
            </label>
            <select
              id="skillGapCareerSelect"
              value={selectedTrack.id}
              onChange={(e) => setSelectedSkillGapCareerId(e.target.value)}
              disabled={skillGapLoading}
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runSkillGapAnalysis(selectedTrack.id)}
              disabled={skillGapLoading}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${skillGapLoading ? "animate-spin" : ""}`} />
              <span>
                {skillGapLoading
                  ? "Analyzing Skill Gaps..."
                  : cachedReport
                    ? "Refresh Analysis"
                    : "Run Skill Gap Analysis"}
              </span>
            </button>
            {skillGapLoading && (
              <button
                type="button"
                onClick={() => cancelAiRequest("skill-gaps")}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-slate-800 text-sm font-medium text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>

        {!isAuthoritativeTarget && (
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

      {/* Error State */}
      {skillGapError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-rose-100">
                Skill Gap Analysis Failed
              </h2>
              <p className="text-sm text-rose-200/90">{skillGapError}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => runSkillGapAnalysis(selectedTrack.id)}
            disabled={skillGapLoading}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-sm font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${skillGapLoading ? "animate-spin" : ""}`} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {skillGapLoading && (
        <section aria-label="Loading skill-gap diagnostic" className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-slate-200">
              <RefreshCw className="w-4 h-4 text-[#3B82F6] animate-spin shrink-0" />
              <span>Analyzing skill gaps for {selectedTrack.title}...</span>
            </div>
            <button
              type="button"
              onClick={() => cancelAiRequest("skill-gaps")}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-3 animate-pulse"
            >
              <div className="h-5 w-44 bg-slate-800 rounded" />
              <div className="h-4 w-full max-w-xl bg-slate-800/70 rounded" />
              <div className="h-20 w-full bg-slate-800/50 rounded-lg" />
            </div>
          ))}
        </section>
      )}

      {/* Empty State */}
      {!skillGapLoading && !cachedReport && !skillGapError && (
        <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 text-center space-y-4">
          <Sparkles className="w-6 h-6 text-[#8B5CF6] mx-auto" />
          <h2 className="text-lg font-semibold text-white">
            No Diagnostic Saved for {selectedTrack.title} Yet
          </h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Run a personalized AI skill-gap analysis to categorize prerequisites into Foundation
            Met, Priority Next, and Long-Term Stretch with beginner-ready first steps.
          </p>
          <button
            type="button"
            onClick={() => runSkillGapAnalysis(selectedTrack.id)}
            disabled={skillGapLoading}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white cursor-pointer"
          >
            <span>Run Diagnostic Now</span>
          </button>
        </section>
      )}

      {/* Categorized Diagnostic Report */}
      {!skillGapLoading && cachedReport && (
        <div className="space-y-6">
          {gapStaleness.isStale && (
            <div
              role="status"
              className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {gapStaleness.reason ||
                    "Your profile changed since this skill-gap diagnostic was generated."}
                </span>
              </div>
              <button
                type="button"
                onClick={() => runSkillGapAnalysis(selectedTrack.id)}
                disabled={skillGapLoading}
                className="px-3 py-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 hover:bg-amber-500/30 font-medium text-white cursor-pointer disabled:opacity-50"
              >
                Regenerate Diagnostic
              </button>
            </div>
          )}

          <AiProvenanceBanner
            aiMeta={cachedReport.aiMeta}
            onRetry={() => runSkillGapAnalysis(selectedTrack.id)}
            loading={skillGapLoading}
          />

          <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#3B82F6]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Overall Readiness Assessment</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {cachedReport.readinessSummary}
            </p>
            {cachedReport.explorationAreas.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                <span className="text-slate-300 font-medium">Recommended Exploration Areas: </span>
                <span>{cachedReport.explorationAreas.join(" · ")}</span>
              </div>
            )}
          </section>

          {STATUS_SECTIONS.map((section) => {
            const items = groupedItems[section.status];
            return (
              <section
                key={section.status}
                className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <h2 className={`text-base font-bold ${section.accentClass}`}>
                      {section.title}
                    </h2>
                    <p className="text-xs text-slate-400">{section.description}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {items.length} {items.length === 1 ? "skill" : "skills"}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No skills currently fall into this category for {selectedTrack.title}.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {items.map((item) => (
                      <article
                        key={`${item.skillId}-${item.skillName}`}
                        className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-semibold text-white">{item.skillName}</h3>
                            <div className="text-xs text-slate-400">
                              {item.category} · Current: {item.currentLevel} · Target:{" "}
                              {item.targetLevel}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{item.rationale}</p>

                        <div className="pt-2 border-t border-slate-800/80 text-xs">
                          <span className="font-medium text-[#3B82F6]">First Step: </span>
                          <span className="text-slate-200">{item.firstStepIdea}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}

          <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4">
            <CuratedResourceList
              title={`Curated Learning & Opportunity Resources for ${selectedTrack.title}`}
              resources={cachedReport.resolvedResources ?? []}
              noVerifiedMatch={
                cachedReport.noVerifiedMatch ??
                (cachedReport.resolvedResources?.length ?? 0) === 0
              }
              noMatchNotice={cachedReport.noMatchNotice}
            />
          </section>

          <div className="flex items-center gap-2 text-xs text-slate-400 px-1">
            <Compass className="w-3.5 h-3.5 text-slate-500" />
            <span>
              Generated{" "}
              <span className="font-mono tabular-nums">
                {new Date(cachedReport.generatedAt).toLocaleDateString()}
              </span>{" "}
              and saved to your CareerOS profile.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
