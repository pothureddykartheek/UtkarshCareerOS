import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Globe,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";
import { OPPORTUNITIES_CATALOG } from "../data/opportunitiesCatalog.ts";
import {
  filterOpportunities,
  formatUnconfirmedField,
} from "../domain/opportunityValidation.ts";
import {
  CAREER_SECTOR_LABELS,
  type CareerSector,
  type JobApplicationItem,
  type OpportunityCategory,
  type OpportunityRecord,
  type OpportunityVerificationStatus,
} from "../domain/types.ts";

const CATEGORY_OPTIONS: Array<{ value: "all" | OpportunityCategory; label: string }> = [
  { value: "all", label: "All Categories" },
  { value: "hackathon", label: "Hackathons" },
  { value: "internship", label: "Internships" },
  { value: "competition", label: "Competitions" },
  { value: "scholarship", label: "Scholarships" },
  { value: "workshop", label: "Workshops" },
];

export function OpportunitiesView() {
  const {
    profile,
    saveProfile,
    setActiveView,
    authoritativeTargetCareerTitle,
  } = useCareerOS();

  const [catalog, setCatalog] = useState<readonly OpportunityRecord[]>(OPPORTUNITIES_CATALOG);
  const [statusFilter, setStatusFilter] = useState<"all" | OpportunityVerificationStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | OpportunityCategory>("all");
  const [sectorFilter, setSectorFilter] = useState<string>("all");
  const [savedOnly, setSavedOnly] = useState(false);

  const bookmarkedIds = profile.discoveryOutputs.bookmarkedOpportunityIds ?? [];
  const trackedApplications = profile.discoveryOutputs.jobApplications ?? [];

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, 10_000);

    fetch("/api/opportunities", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { opportunities?: OpportunityRecord[] };
        if (active && Array.isArray(data.opportunities) && data.opportunities.length > 0) {
          setCatalog(data.opportunities);
        }
      })
      .catch(() => {
        // Fallback to local validated OPPORTUNITIES_CATALOG when backend is unavailable or timed out
      })
      .finally(() => {
        clearTimeout(timer);
      });

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const baseFiltered = useMemo(
    () =>
      filterOpportunities(catalog, {
        statusFilter,
        categoryFilter,
        sectorFilter,
      }),
    [catalog, statusFilter, categoryFilter, sectorFilter]
  );

  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  const displayed = useMemo(() => {
    const applySaved = (list: OpportunityRecord[]) =>
      savedOnly ? list.filter((opp) => bookmarkedSet.has(opp.id)) : list;
    return {
      all: applySaved(baseFiltered.all),
      verified: applySaved(baseFiltered.verified),
      unverified: applySaved(baseFiltered.unverified),
      samples: applySaved(baseFiltered.samples),
    };
  }, [baseFiltered, savedOnly, bookmarkedSet]);

  async function toggleBookmark(id: string) {
    const nextBookmarks = bookmarkedSet.has(id)
      ? bookmarkedIds.filter((item) => item !== id)
      : [...bookmarkedIds, id];

    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        bookmarkedOpportunityIds: nextBookmarks,
      },
    });
  }

  async function handleTrackInJobs(opp: OpportunityRecord) {
    if (opp.verificationStatus === "sample") return;
    const alreadyTracked = trackedApplications.some(
      (app) => app.title === opp.title && app.company === (opp.organizer ?? "External Portal")
    );
    if (alreadyTracked) {
      setActiveView("jobs");
      return;
    }

    const newItem: JobApplicationItem = {
      id: `app_${Date.now().toString(36)}`,
      title: opp.title,
      company: opp.organizer ?? "External Portal",
      location: formatUnconfirmedField(opp.location),
      status: "applied",
      appliedDate: new Date().toISOString().split("T")[0],
      notes: opp.officialDirectUrl
        ? `Tracked from Discover Opportunities (${opp.officialDirectUrl})`
        : "Tracked from Discover Opportunities",
    };

    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        jobApplications: [newItem, ...trackedApplications],
      },
    });
  }

  function resetFilters() {
    setStatusFilter("all");
    setCategoryFilter("all");
    setSectorFilter("all");
    setSavedOnly(false);
  }

  function renderOpportunityCard(opp: OpportunityRecord) {
    const isBookmarked = bookmarkedSet.has(opp.id);
    const isVerified = opp.verificationStatus === "verified";
    const isUnverified = opp.verificationStatus === "unverified";
    const isSample = opp.verificationStatus === "sample";

    const isTracked =
      !isSample &&
      trackedApplications.some(
        (app) => app.title === opp.title && app.company === (opp.organizer ?? "External Portal")
      );

    return (
      <div
        key={opp.id}
        data-opportunity-id={opp.id}
        data-verification-status={opp.verificationStatus}
        className={`rounded-xl border p-5 space-y-4 shadow-md flex flex-col justify-between ${
          isVerified
            ? "border-emerald-500/30 bg-[#111B2E]"
            : isUnverified
              ? "border-amber-500/30 bg-[#111B2E]"
              : "border-slate-700/80 border-dashed bg-[#0D1627]"
        }`}
      >
        <div className="space-y-3">
          {/* Top badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Verified Opportunity</span>
                </span>
              )}
              {isUnverified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Unverified Listing</span>
                </span>
              )}
              {isSample && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-purple-500/15 text-purple-200 border border-purple-500/35">
                  <FlaskConical className="w-3 h-3" />
                  <span>Illustrative Sample — Fictional Example</span>
                </span>
              )}
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                {opp.category}
              </span>
            </div>

            {!isSample && (
              <span className="text-[11px] font-mono text-slate-400">
                {CAREER_SECTOR_LABELS[opp.sector as CareerSector] ?? opp.sector}
              </span>
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-white">{opp.title}</h3>
            {!isSample && (
              <div className="text-xs font-semibold text-slate-400 mt-0.5">
                Organizer: <span className="text-slate-200">{formatUnconfirmedField(opp.organizer)}</span>
              </div>
            )}
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{opp.description}</p>

          {/* Structured evidence metadata */}
          {isSample ? (
            <div className="rounded-lg border border-purple-500/25 bg-purple-950/20 p-3 text-[11px] text-purple-100/90 space-y-1">
              <div className="font-semibold">Fictional Example Notice</div>
              <p className="text-purple-200/80">
                {opp.verificationEvidence}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-3 space-y-2 text-[11px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex items-start gap-1.5 text-slate-400">
                  <Calendar className="w-3.5 h-3.5 text-[#3B82F6] shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400">Deadline: </span>
                    <span className="text-slate-200 font-medium">
                      {formatUnconfirmedField(opp.deadline)}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-1.5 text-slate-400">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400">Location: </span>
                    <span className="text-slate-200 font-medium">
                      {formatUnconfirmedField(opp.location)}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-1.5 text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C9A45C] shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400">Last Verified: </span>
                    <span className="text-slate-200 font-mono">
                      {formatUnconfirmedField(opp.lastVerifiedDate)}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-1.5 text-slate-400">
                  <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <div className="truncate">
                    <span className="text-slate-400">Direct URL: </span>
                    <span className="text-slate-200 font-mono">
                      {opp.officialDirectUrl ?? "Not confirmed"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-1 border-t border-slate-800/80 text-slate-300">
                <strong className="text-slate-200">Eligibility Evidence: </strong>
                {formatUnconfirmedField(opp.eligibility)}
              </div>

              <div className="text-slate-400">
                <strong className="text-slate-300">Verification Note: </strong>
                {opp.verificationEvidence}
              </div>
            </div>
          )}
        </div>

        {/* Card Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleBookmark(opp.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                isBookmarked
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                  : "border-slate-700 bg-slate-800 text-slate-300 hover:text-white"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{isBookmarked ? "Saved" : "Save"}</span>
            </button>

            {!isSample && (
              <button
                type="button"
                onClick={() => void handleTrackInJobs(opp)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                  isTracked
                    ? "bg-[#3B82F6]/15 border-[#3B82F6]/35 text-blue-300"
                    : "border-slate-700 bg-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>{isTracked ? "Tracked in Jobs" : "Track Application"}</span>
              </button>
            )}
          </div>

          {!isSample && opp.officialDirectUrl && (
            <a
              href={opp.officialDirectUrl}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                isVerified
                  ? "bg-[#176B50] hover:bg-emerald-700 text-white"
                  : "border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200"
              }`}
            >
              <span>{isVerified ? "Official Opportunity URL" : "Unverified Portal Link"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    );
  }

  function renderNoVerifiedEmptyState() {
    const activeCatLabel =
      categoryFilter === "all"
        ? "matching"
        : CATEGORY_OPTIONS.find((c) => c.value === categoryFilter)?.label.toLowerCase() ?? categoryFilter;
    return (
      <div
        data-testid="no-verified-opportunities-empty"
        className="rounded-xl border border-dashed border-emerald-500/30 bg-[#111B2E]/60 p-8 text-center space-y-3"
      >
        <ShieldCheck className="w-9 h-9 text-emerald-400/70 mx-auto" />
        <h3 className="text-sm font-bold text-white">
          No verified {activeCatLabel} opportunities are currently available
        </h3>
        <p className="text-xs text-slate-400 max-w-xl mx-auto leading-relaxed">
          Utkarsh CareerOS only displays listings as Verified when the exact opportunity identity, organizer, eligibility evidence, and official direct URL are confirmed. Unconfirmed portals and fictional examples are never promoted to verified status.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-[#176B50] hover:bg-emerald-700 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            View All Verified Categories
          </button>
          <button
            type="button"
            onClick={() => setActiveView("jobs")}
            className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            Open Application Tracker
          </button>
        </div>
      </div>
    );
  }

  const sectorKeys = Array.from(new Set(catalog.map((c) => c.sector)));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800/80 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30">
              Module 5
            </span>
            <span className="text-xs text-slate-400">
              Verified Opportunities, Unverified Portals &amp; Samples
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">Discover Opportunities</h1>
          <p className="text-sm text-slate-400">
            Active target: <span className="text-slate-200 font-medium">{authoritativeTargetCareerTitle}</span> ·{" "}
            <span className="text-slate-200 font-medium">{formatAcademicYearLabel(profile.identity.academicYear)}</span>. Strictly separates verified direct opportunity pages from unverified portal directories and fictional examples.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveView("jobs")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-[#111B2E] hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer shrink-0"
        >
          <Briefcase className="w-4 h-4 text-[#C9A45C]" />
          <span>Tracked Applications ({trackedApplications.length})</span>
        </button>
      </div>

      {/* Verification Policy Banner */}
      <div className="rounded-xl border border-emerald-500/30 bg-[#111B2E] p-4 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <h2 className="font-semibold text-white uppercase tracking-wider">
            Opportunity Verification &amp; Anti-Fabrication Standard
          </h2>
          <p className="text-slate-300 leading-relaxed">
            <strong>Verified Opportunities</strong> link directly to official program pages with confirmed organizer, eligibility evidence, and last-verified date (any unconfirmed deadline reads <em>&quot;Not confirmed&quot;</em>).{" "}
            <strong>Unverified Listings</strong> point to general portals without confirmed cohort details.{" "}
            <strong>Illustrative Samples</strong> are fictional examples with zero invented dates, eligibility, stipends, or external links.
          </p>
        </div>
      </div>

      {/* Verification Tier Filter + Category & Sector Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: "all", label: `All Listings (${catalog.length})` },
              {
                value: "verified",
                label: `Verified Opportunities (${catalog.filter((c) => c.verificationStatus === "verified").length})`,
              },
              {
                value: "unverified",
                label: `Unverified Listings (${catalog.filter((c) => c.verificationStatus === "unverified").length})`,
              },
              {
                value: "sample",
                label: `Illustrative Samples (${catalog.filter((c) => c.verificationStatus === "sample").length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab.value
                  ? "bg-[#176B50] text-white"
                  : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategoryFilter(cat.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  categoryFilter === cat.value
                    ? "bg-[#3B82F6] text-white"
                    : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by sector"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#3B82F6]"
            >
              <option value="all">All Sectors</option>
              {sectorKeys.map((sec) => (
                <option key={sec} value={sec}>
                  {CAREER_SECTOR_LABELS[sec as CareerSector] ?? sec}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSavedOnly(!savedOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                savedOnly
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                  : "border-slate-700 bg-[#111B2E] text-slate-300 hover:text-white"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved ({bookmarkedIds.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 1: Verified Opportunities */}
      {(statusFilter === "all" || statusFilter === "verified") && (
        <section className="space-y-3" aria-label="Verified Opportunities">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Verified Opportunities ({displayed.verified.length})</span>
            </h2>
          </div>

          {displayed.verified.length === 0 ? (
            renderNoVerifiedEmptyState()
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayed.verified.map(renderOpportunityCard)}
            </div>
          )}
        </section>
      )}

      {/* Section 2: Unverified Listings */}
      {(statusFilter === "all" || statusFilter === "unverified") && (
        <section className="space-y-3" aria-label="Unverified Listings">
          <h2 className="text-sm font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Unverified Listings ({displayed.unverified.length})</span>
          </h2>

          {displayed.unverified.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#111B2E]/40 p-6 text-center text-xs text-slate-400">
              No unverified listings match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayed.unverified.map(renderOpportunityCard)}
            </div>
          )}
        </section>
      )}

      {/* Section 3: Illustrative Sample Opportunities */}
      {(statusFilter === "all" || statusFilter === "sample") && (
        <section className="space-y-3" aria-label="Illustrative Sample Opportunities">
          <h2 className="text-sm font-bold text-purple-300 uppercase tracking-wider flex items-center gap-2">
            <FlaskConical className="w-4 h-4" />
            <span>Illustrative Samples — Fictional Examples ({displayed.samples.length})</span>
          </h2>

          {displayed.samples.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-[#111B2E]/40 p-6 text-center text-xs text-slate-400">
              No illustrative sample examples match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayed.samples.map(renderOpportunityCard)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
