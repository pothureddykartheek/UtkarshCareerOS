import { AlertTriangle, Map as MapIcon, RefreshCw, Sparkles } from "lucide-react";
import { CAREER_CATALOG, CAREER_DOMAIN_LABELS, getCareerTrackById } from "../data/careerCatalog.ts";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { AiProvenanceBanner, CuratedResourceList } from "./AiProvenanceBanner.tsx";

export function RoadmapView() {
  const {
    profile,
    selectedRoadmapCareerId,
    setSelectedRoadmapCareerId,
    roadmapLoading,
    roadmapError,
    generateRoadmap,
    startOnboarding,
  } = useCareerOS();

  const selectedTrack =
    getCareerTrackById(selectedRoadmapCareerId) ?? CAREER_CATALOG[0];
  const cachedRoadmap = profile.discoveryOutputs.roadmaps?.[selectedTrack.id];

  if (!profile.moduleProgress.discoverCompleted) {
    return (
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 sm:p-10 space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-[#8B5CF6]">
          <MapIcon className="w-4 h-4" />
          <span>Module 2 · Career Roadmap</span>
        </div>
        <h1 className="text-2xl font-bold text-white">
          Complete Your Baseline Profile First
        </h1>
        <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
          Personalized roadmaps pace milestones to your academic year, weekly study hours, and
          curated learning resources. Complete the 4-step onboarding to unlock your roadmap.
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

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-5">
        <div className="space-y-1 border-b border-slate-800/80 pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="text-[#8B5CF6] font-medium">Career Roadmap</span>
            <span aria-hidden="true">·</span>
            <span>{CAREER_DOMAIN_LABELS[selectedTrack.domain]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {profile.identity.weeklyHoursAvailable} hrs/wk
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Phased Roadmap: {selectedTrack.title}
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Structured phases, milestones, deliverables, and curated catalog resources &amp; student
            opportunities calibrated to your current schedule.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="flex-1 max-w-md space-y-1.5">
            <label htmlFor="roadmapCareerSelect" className="block text-xs font-medium text-slate-300">
              Select Career Track
            </label>
            <select
              id="roadmapCareerSelect"
              value={selectedTrack.id}
              onChange={(e) => setSelectedRoadmapCareerId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#080E1A] px-3.5 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
            >
              {CAREER_CATALOG.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title}
                  {profile.careerState.targetCareerId === track.id ? " (Pinned Target)" : ""}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => generateRoadmap(selectedTrack.id)}
            disabled={roadmapLoading}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${roadmapLoading ? "animate-spin" : ""}`} />
            <span>
              {roadmapLoading
                ? "Building Roadmap..."
                : cachedRoadmap
                  ? "Refresh Roadmap"
                  : "Generate Roadmap"}
            </span>
          </button>
        </div>
      </section>

      {roadmapError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-rose-100">Roadmap Generation Failed</h2>
              <p className="text-sm text-rose-200/90">{roadmapError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => generateRoadmap(selectedTrack.id)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {!roadmapLoading && !cachedRoadmap && !roadmapError && (
        <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 text-center space-y-4">
          <Sparkles className="w-6 h-6 text-[#8B5CF6] mx-auto" />
          <h2 className="text-lg font-semibold text-white">
            No Roadmap Saved for {selectedTrack.title} Yet
          </h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Generate a phased roadmap linking milestones directly to curated documentation, courses,
            and beginner-accessible student opportunities.
          </p>
          <button
            type="button"
            onClick={() => generateRoadmap(selectedTrack.id)}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-sm font-medium text-white cursor-pointer"
          >
            <span>Generate Roadmap</span>
          </button>
        </section>
      )}

      {!roadmapLoading && cachedRoadmap && (
        <div className="space-y-6">
          <AiProvenanceBanner
            aiMeta={cachedRoadmap.aiMeta}
            onRetry={() => generateRoadmap(selectedTrack.id)}
            loading={roadmapLoading}
          />

          <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-2">
            <div className="text-xs font-mono text-[#3B82F6]">{cachedRoadmap.horizonLabel}</div>
            <p className="text-sm text-slate-200 leading-relaxed">{cachedRoadmap.overview}</p>
          </section>

          <div className="space-y-5">
            {cachedRoadmap.phases.map((phase) => (
              <article
                key={phase.phaseNumber}
                className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div>
                    <div className="text-xs font-mono text-[#8B5CF6]">
                      Phase 0{phase.phaseNumber} · {phase.durationLabel}
                    </div>
                    <h2 className="text-lg font-bold text-white">{phase.title}</h2>
                  </div>
                  <div className="text-xs text-slate-400">
                    Focus: {phase.focusSkills.join(" · ")}
                  </div>
                </div>

                <ul className="space-y-1.5 text-sm text-slate-300">
                  {phase.milestones.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>

                <div className="rounded-lg border border-slate-800 bg-[#080E1A] px-4 py-3 text-xs">
                  <span className="font-semibold text-[#3B82F6]">Phase Deliverable: </span>
                  <span className="text-slate-200">{phase.deliverable}</span>
                </div>

                <CuratedResourceList
                  title="Phase Curated Resources"
                  resources={phase.resolvedResources}
                  noVerifiedMatch={phase.noVerifiedMatch}
                  noMatchNotice="No curated catalog resource matched this phase."
                />
              </article>
            ))}
          </div>

          <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6">
            <CuratedResourceList
              title="Curated Hackathons, Programs & Student Opportunities"
              resources={cachedRoadmap.resolvedOpportunities}
              noVerifiedMatch={cachedRoadmap.resolvedOpportunities.length === 0}
              noMatchNotice="No curated student opportunity matched this roadmap yet."
            />
          </section>
        </div>
      )}
    </div>
  );
}
