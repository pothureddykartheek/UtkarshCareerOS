import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Columns3,
  Eye,
  Pin,
  Search,
  Target,
  X,
} from "lucide-react";
import { CAREER_CATALOG, CAREER_DOMAIN_LABELS, getCareerTrackById } from "../data/careerCatalog.ts";
import type { CareerDomain, CareerTrack } from "../domain/types.ts";
import {
  filterCareerCatalog,
  type BeginnerFilter,
  type DomainFilter,
} from "../domain/discoverSelectors.ts";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";

const DOMAIN_TABS: { id: DomainFilter; label: string }[] = [
  { id: "all", label: "All Domains" },
  ...(Object.keys(CAREER_DOMAIN_LABELS) as CareerDomain[]).map((key) => ({
    id: key,
    label: CAREER_DOMAIN_LABELS[key],
  })),
];

const BEGINNER_TABS: { id: BeginnerFilter; label: string }[] = [
  { id: "all", label: "All Levels" },
  { id: "beginner-friendly", label: "Beginner Friendly" },
  { id: "steeper-ramp", label: "Steeper Ramp" },
];

export function ExploreCatalog() {
  const {
    profile,
    setActiveView,
    toggleShortlistCareer,
    markCareerExplored,
    pinTargetCareer,
    openSkillGapsForCareer,
  } = useCareerOS();

  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<DomainFilter>("all");
  const [beginnerFilter, setBeginnerFilter] = useState<BeginnerFilter>("all");
  const [inspectedCareerId, setInspectedCareerId] = useState<string | null>(null);

  const filteredTracks = useMemo(
    () => filterCareerCatalog(query, domainFilter, beginnerFilter),
    [query, domainFilter, beginnerFilter]
  );

  const inspectedTrack: CareerTrack | undefined = useMemo(
    () => getCareerTrackById(inspectedCareerId),
    [inspectedCareerId]
  );

  const recommendationMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const rec of profile.discoveryOutputs.recommendations) {
      map.set(rec.careerId, rec.matchScore);
    }
    return map;
  }, [profile.discoveryOutputs.recommendations]);

  useEffect(() => {
    if (!inspectedCareerId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setInspectedCareerId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedCareerId]);

  function handleInspect(careerId: string) {
    setInspectedCareerId(careerId);
    void markCareerExplored(careerId);
  }

  const shortlistCount = profile.careerState.shortlistedCareerIds.length;
  const exploredCount = profile.careerState.exploredCareerIds.length;

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-[#8B5CF6] font-medium">Explore Catalog</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{CAREER_CATALOG.length} Tracks</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Explored: {exploredCount}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Shortlisted: {shortlistCount}/3</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Technology, Product &amp; Design Paths
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Inspect day-to-day reality, core prerequisites, and starter projects calibrated to{" "}
              {formatAcademicYearLabel(profile.identity.academicYear)}. Shortlist up to 3 paths to
              compare them side by side.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveView("compare")}
            disabled={shortlistCount < 2}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-45 text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Columns3 className="w-4 h-4" />
            <span>Compare Shortlist ({shortlistCount}/3)</span>
          </button>
        </div>

        {/* Search & Beginner Readiness Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search roles, skills, or entry titles..."
              aria-label="Search career catalog"
              className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#080E1A] pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by beginner readiness"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#080E1A] border border-slate-800"
          >
            {BEGINNER_TABS.map((tab) => {
              const active = beginnerFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBeginnerFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active ? "bg-[#3B82F6] text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Domain Filter Tabs */}
        <div
          role="group"
          aria-label="Filter by career domain"
          className="flex flex-wrap items-center gap-2"
        >
          {DOMAIN_TABS.map((tab) => {
            const active = domainFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDomainFilter(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[#3B82F6]/20 text-white border border-[#3B82F6]"
                    : "bg-[#080E1A] text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-700"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Empty Search Results */}
      {filteredTracks.length === 0 ? (
        <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-white">No Matching Career Tracks</h2>
          <p className="text-sm text-slate-400">
            Try clearing your search query or switching back to All Domains.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setDomainFilter("all");
              setBeginnerFilter("all");
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-sm font-medium text-white cursor-pointer"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <section
          aria-label="Career catalog grid"
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {filteredTracks.map((track) => {
            const isShortlisted = profile.careerState.shortlistedCareerIds.includes(track.id);
            const isExplored = profile.careerState.exploredCareerIds.includes(track.id);
            const isTarget = profile.careerState.targetCareerId === track.id;
            const matchScore = recommendationMap.get(track.id);
            const shortlistFull = !isShortlisted && shortlistCount >= 3;

            return (
              <article
                key={track.id}
                className={`rounded-xl border p-6 flex flex-col justify-between gap-5 transition-colors ${
                  isTarget
                    ? "border-[#3B82F6] bg-[#111B2E]"
                    : "border-slate-800 bg-[#111B2E]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[#8B5CF6] font-medium">
                        {CAREER_DOMAIN_LABELS[track.domain]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{track.beginnerFriendly ? "Beginner friendly" : "Steeper ramp"}</span>
                      {isExplored && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-300">Explored</span>
                        </>
                      )}
                    </div>

                    {typeof matchScore === "number" && (
                      <span className="font-mono tabular-nums text-emerald-400">
                        {matchScore}/100 Fit
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-white">{track.title}</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">{track.tagline}</p>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs border-t border-slate-800/80">
                    <div>
                      <div className="text-slate-400">Coding</div>
                      <div className="font-mono tabular-nums text-white font-medium">
                        {track.codingIntensity}/5
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Math</div>
                      <div className="font-mono tabular-nums text-white font-medium">
                        {track.mathDepth}/5
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Internships</div>
                      <div className="text-white font-medium capitalize">
                        {track.internshipAccessibility}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleInspect(track.id)}
                    className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-[#17233B] text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-400" />
                    <span>Inspect Role</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleShortlistCareer(track.id)}
                    disabled={shortlistFull}
                    title={
                      shortlistFull
                        ? "Shortlist limit of 3 reached"
                        : isShortlisted
                          ? "Remove from shortlist"
                          : "Add to comparison shortlist"
                    }
                    className={`min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isShortlisted
                        ? "bg-[#3B82F6] text-white"
                        : "border border-slate-700 bg-[#080E1A] hover:bg-[#17233B] text-slate-200"
                    }`}
                  >
                    {isShortlisted ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Shortlisted</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5 text-[#3B82F6]" />
                        <span>Shortlist</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Career Detail Modal */}
      {inspectedTrack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="career-detail-title"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setInspectedCareerId(null)}
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#111B2E] p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="text-[#8B5CF6] font-medium">
                    {CAREER_DOMAIN_LABELS[inspectedTrack.domain]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Learning curve: {inspectedTrack.learningCurve}</span>
                  <span aria-hidden="true">·</span>
                  <span>Internships: {inspectedTrack.internshipAccessibility}</span>
                </div>
                <h2 id="career-detail-title" className="text-2xl font-bold text-white">
                  {inspectedTrack.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setInspectedCareerId(null)}
                aria-label="Close role details"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-[#080E1A] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{inspectedTrack.summary}</p>

            {/* Day-to-Day Work Balance */}
            <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-200">
                Typical Day-to-Day Work Split
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-slate-400">Building</div>
                  <div className="text-base font-mono tabular-nums text-white font-semibold">
                    {inspectedTrack.dailyWorkBalance.building}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Problem Solving</div>
                  <div className="text-base font-mono tabular-nums text-white font-semibold">
                    {inspectedTrack.dailyWorkBalance.problemSolving}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Collaboration</div>
                  <div className="text-base font-mono tabular-nums text-white font-semibold">
                    {inspectedTrack.dailyWorkBalance.collaboration}%
                  </div>
                </div>
              </div>
            </div>

            {/* Core Skills */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-200">Core Skills &amp; Sequence</h3>
              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#080E1A]">
                {inspectedTrack.coreSkills.map((skill) => (
                  <div
                    key={skill.skillId}
                    className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="text-white">{skill.name}</span>
                    <span className="text-xs text-slate-400 capitalize">{skill.priority}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Starter Projects & Trade-Off */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2">
                <h3 className="text-xs font-semibold text-[#3B82F6]">
                  {profile.careerStage === "undergraduate" &&
                  profile.identity.academicYear === "1st-year"
                    ? "First-Year Project Ideas"
                    : "Starter Project Ideas"}
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  {inspectedTrack.firstYearProjects.map((proj, i) => (
                    <li key={i}>• {proj}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2">
                <h3 className="text-xs font-semibold text-amber-400">Reality &amp; Trade-Off</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {inspectedTrack.honestTradeOff}
                </p>
                <div className="pt-1 text-xs text-slate-400">
                  Entry roles: {inspectedTrack.entryRoles.join(" · ")}
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => pinTargetCareer(inspectedTrack.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  profile.careerState.targetCareerId === inspectedTrack.id
                    ? "bg-[#3B82F6] text-white"
                    : "border border-slate-700 bg-[#080E1A] hover:bg-[#17233B] text-white"
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>
                  {profile.careerState.targetCareerId === inspectedTrack.id
                    ? "Pinned Target"
                    : "Pin as Target Career"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectedCareerId(null);
                  openSkillGapsForCareer(inspectedTrack.id);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-[#17233B] text-xs font-medium text-white whitespace-nowrap cursor-pointer"
              >
                <Target className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Analyze Skill Gaps</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
