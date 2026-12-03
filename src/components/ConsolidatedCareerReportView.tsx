import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GitBranch,
  GraduationCap,
  Layers,
  ListChecks,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  UserCheck,
} from "lucide-react";
import type {
  ConsolidatedReportSections,
  MultiAgentAssessmentSnapshot,
  ReportProvenanceType,
  ReportSectionMeta,
  StudentProfile,
} from "../domain/types.ts";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";
import { generateCareerReportPdf } from "../utils/pdfExport.ts";

export interface ConsolidatedCareerReportViewProps {
  report: NonNullable<MultiAgentAssessmentSnapshot["consolidatedReport"]>;
  profile?: StudentProfile | null;
  isStale: boolean;
  staleReason: string | null;
  loading: boolean;
  onRerun: () => void;
  onSelectTargetCareer?: (careerId: string) => Promise<void> | void;
}

const SECTION_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;
type SectionNumber = (typeof SECTION_NUMBERS)[number];

const FALLBACK_TITLES: Record<SectionNumber, string> = {
  1: "Executive Career Summary",
  2: "Student Profile Analysis",
  3: "Strengths and Development Areas",
  4: "Ranked Career Recommendations",
  5: "Career-Fit Explanations",
  6: "Readiness Assessment & Transparent Score",
  7: "Recommended Education and Career Pathways",
  8: "Short-, Medium- and Long-Term Roadmap",
  9: "Skill-Gap Analysis",
  10: "Learning Recommendations",
  11: "Project and Portfolio Recommendations",
  12: "Internship and Hackathon Opportunity Section",
  13: "Scholarship and Competition Recommendations",
  14: "Professional Identity Guidance",
  15: "First-Week Action Plan",
  16: "Long-Term Milestones",
  17: "Important Assumptions and Limitations",
};

const SECTION_ICONS: Record<SectionNumber, typeof FileText> = {
  1: Sparkles,
  2: UserCheck,
  3: Award,
  4: Compass,
  5: Target,
  6: CheckCircle2,
  7: GraduationCap,
  8: GitBranch,
  9: Layers,
  10: BookOpen,
  11: FolderGit2,
  12: Briefcase,
  13: Award,
  14: UserCheck,
  15: ListChecks,
  16: Clock,
  17: ShieldAlert,
};

function getProvenanceBadgeClasses(type?: ReportProvenanceType): string {
  switch (type) {
    case "live-ai":
      return "bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300";
    case "mixed-ai-deterministic":
      return "bg-blue-500/15 border-blue-500/35 text-blue-700 dark:text-blue-300";
    case "deterministic":
      return "bg-violet-500/15 border-violet-500/35 text-violet-700 dark:text-violet-300";
    case "rule-based-fallback":
      return "bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300";
    case "degraded-failed":
      return "bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300";
    default:
      return "bg-slate-500/15 border-slate-500/30 text-slate-700 dark:text-slate-300";
  }
}

function getIndexDotClass(type?: ReportProvenanceType): string {
  switch (type) {
    case "live-ai":
      return "bg-emerald-500";
    case "mixed-ai-deterministic":
      return "bg-blue-500";
    case "deterministic":
      return "bg-violet-500";
    case "rule-based-fallback":
      return "bg-amber-500";
    case "degraded-failed":
      return "bg-rose-500";
    default:
      return "bg-slate-400";
  }
}

export function ConsolidatedCareerReportView({
  report,
  profile,
  isStale,
  staleReason,
  loading,
  onRerun,
  onSelectTargetCareer,
}: ConsolidatedCareerReportViewProps) {
  const sections = report.sections as ConsolidatedReportSections;
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const handleDownloadPdf = () => {
    const res = generateCareerReportPdf({ report, profile, filename: `Utkarsh_CareerOS_Report_${report.targetCareerTitle || "Career"}.pdf` });
    if (!res.success) {
      setExportMessage(res.error || "Failed to generate PDF.");
    } else {
      setExportMessage("PDF downloaded successfully!");
      setTimeout(() => setExportMessage(null), 4000);
    }
  };

  const handleDownloadLearningPlanPdf = () => {
    const res = generateCareerReportPdf({ report, profile, filename: `Utkarsh_CareerOS_LearningPlan_${report.targetCareerTitle || "Career"}.pdf`, isLearningPlanOnly: true });
    if (!res.success) {
      setExportMessage(res.error || "Failed to generate Learning Plan PDF.");
    } else {
      setExportMessage("Learning Plan PDF downloaded successfully!");
      setTimeout(() => setExportMessage(null), 4000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const defaultExpanded = useMemo(() => {
    const initial = new Set<number>([1, 4, 6, 15]);
    for (const num of SECTION_NUMBERS) {
      const sec = sections[num] as { meta?: ReportSectionMeta } | undefined;
      if (sec?.meta?.affectedByFailure) {
        initial.add(num);
        initial.add(17);
      }
    }
    if ((sections[17]?.unresolvedConflicts?.length ?? 0) > 0) {
      initial.add(17);
    }
    return initial;
  }, [sections]);

  const [expandedSections, setExpandedSections] = useState<Set<number>>(defaultExpanded);
  const [activeNavSection, setActiveNavSection] = useState<number>(1);
  const [filterMode, setFilterMode] = useState<"all" | "attention">("all");

  const hasLegacyReportShape = !sections[1]?.meta;

  const toggleSection = (num: number) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(num)) {
        next.delete(num);
      } else {
        next.add(num);
      }
      return next;
    });
  };

  const expandAll = () => setExpandedSections(new Set(SECTION_NUMBERS));
  const collapseToHighlights = () => setExpandedSections(new Set([1, 4, 6, 15]));

  const navigateToSection = (num: number) => {
    setActiveNavSection(num);
    setExpandedSections((prev) => {
      const next = new Set(prev);
      next.add(num);
      return next;
    });
    const el = document.getElementById(`report-section-${num}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const formattedTimestamp = useMemo(() => {
    const dt = new Date(report.generatedAt);
    return Number.isNaN(dt.getTime()) ? report.generatedAt : dt.toLocaleString();
  }, [report.generatedAt]);

  const visibleSections = useMemo(() => {
    if (filterMode === "all") return SECTION_NUMBERS;
    return SECTION_NUMBERS.filter((num) => {
      const meta = (sections[num] as { meta?: ReportSectionMeta } | undefined)?.meta;
      return Boolean(meta?.affectedByFailure || meta?.affectedByFallback);
    });
  }, [filterMode, sections]);

  const attentionCount = useMemo(() => {
    return SECTION_NUMBERS.filter((num) => {
      const meta = (sections[num] as { meta?: ReportSectionMeta } | undefined)?.meta;
      return Boolean(meta?.affectedByFailure || meta?.affectedByFallback);
    }).length;
  }, [sections]);

  return (
    <div className="space-y-6">
      {/* Report Metadata Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111B2E] p-5 sm:p-6 space-y-4 shadow-xs dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-md bg-[#176B50]/15 border border-[#176B50]/35 text-[#176B50] dark:text-emerald-300 font-semibold">
                Consolidated 17-Section Career Report
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                ID: {report.assessmentId}
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                · Profile v{report.profileVersion ?? 1}
              </span>
              {report.academicYear && (
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  · {formatAcademicYearLabel(report.academicYear)}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Multi-Agent Intelligence Report — {report.targetCareerTitle ?? "Career Alignment"}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Generated: <time dateTime={report.generatedAt}>{formattedTimestamp}</time>
              </span>
              {report.aiSummary && (
                <span>
                  · Live AI: <strong className="text-slate-900 dark:text-slate-200">{report.aiSummary.aiGeneratedCount}/7</strong> · Fallback:{" "}
                  <strong className="text-slate-900 dark:text-slate-200">{report.aiSummary.fallbackCount}</strong> · Failed:{" "}
                  <strong className={report.aiSummary.failedCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-slate-200"}>
                    {report.aiSummary.failedCount}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#C9A45C]/40 bg-[#C9A45C]/10 hover:bg-[#C9A45C]/25 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer shadow-xs"
              title="Download Full Career Report as PDF (All 17 Sections)"
            >
              <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Download Full Career Report (PDF)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadLearningPlanPdf}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Export Learning Plan PDF"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
              <span>Export Learning Plan (PDF)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Print Report"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Print Report</span>
            </button>
            <button
              type="button"
              onClick={expandAll}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Expand All (17)
            </button>
            <button
              type="button"
              onClick={collapseToHighlights}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Collapse to Key Sections
            </button>
            <button
              type="button"
              onClick={onRerun}
              disabled={loading}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#176B50] hover:bg-emerald-700 disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>{isStale ? "Regenerate Report" : "Refresh Report"}</span>
            </button>
          </div>
        </div>

        {exportMessage && (
          <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 p-3 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200">
            <span>{exportMessage}</span>
          </div>
        )}

        {(isStale || hasLegacyReportShape) && (
          <div
            role="status"
            className="rounded-lg border border-amber-400/50 bg-amber-50 dark:bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                {hasLegacyReportShape
                  ? "This stored assessment predates the full 17-section provenance schema. Click Regenerate Report to populate complete per-section metadata and pathway analysis."
                  : staleReason || "Your student profile or active target career changed since this report was generated."}
              </span>
            </div>
            <button
              type="button"
              onClick={onRerun}
              disabled={loading}
              className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-medium cursor-pointer"
            >
              Refresh Now
            </button>
          </div>
        )}

        {/* Provenance Legend */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Provenance Key:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Live AI
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500" /> Live AI + Deterministic
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-violet-500" /> Deterministic Engine
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Rule-Based Fallback (Not AI)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> Agent Failure Impact
          </span>
        </div>
      </div>

      {/* Main Split Layout: Sticky Navigable Index + 17 Expandable Report Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
        {/* Navigable Report Index */}
        <aside
          aria-label="Consolidated Report Section Index"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111B2E] p-4 space-y-3 lg:sticky lg:top-20 shadow-xs dark:shadow-none"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Report Index (17 Sections)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any section to expand &amp; jump
              </p>
            </div>
          </div>

          {attentionCount > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`flex-1 py-1 px-2 rounded text-[11px] font-medium cursor-pointer ${
                  filterMode === "all"
                    ? "bg-[#3B82F6] text-white"
                    : "bg-slate-100 dark:bg-[#0B1221] text-slate-600 dark:text-slate-400"
                }`}
              >
                All (17)
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("attention")}
                className={`flex-1 py-1 px-2 rounded text-[11px] font-medium cursor-pointer ${
                  filterMode === "attention"
                    ? "bg-amber-600 text-white"
                    : "bg-slate-100 dark:bg-[#0B1221] text-slate-600 dark:text-slate-400"
                }`}
              >
                Fallback/Failed ({attentionCount})
              </button>
            </div>
          )}

          <nav className="space-y-1 max-h-[65vh] overflow-y-auto pr-1">
            {SECTION_NUMBERS.map((num) => {
              const sec = sections[num] as { title?: string; meta?: ReportSectionMeta } | undefined;
              const title = sec?.title ?? FALLBACK_TITLES[num];
              const meta = sec?.meta;
              const isSelected = activeNavSection === num;
              const isOpen = expandedSections.has(num);

              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => navigateToSection(num)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-start gap-2 cursor-pointer border ${
                    isSelected
                      ? "bg-[#176B50]/12 border-[#176B50]/35 text-slate-900 dark:bg-[#176B50]/25 dark:border-[#176B50]/60 dark:text-white font-semibold"
                      : "border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0 mt-0.5">
                    {String(num).padStart(2, "0")}
                  </span>
                  <span className="flex-1 min-w-0 leading-snug">{title}</span>
                  <span className="flex items-center gap-1 shrink-0 mt-1">
                    <span
                      className={`w-2 h-2 rounded-full ${getIndexDotClass(meta?.provenanceType)}`}
                      title={meta?.provenanceLabel ?? "Consolidated section"}
                    />
                    {isOpen && (
                      <ChevronDown className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Sections List */}
        <div className="space-y-4 min-w-0">
          {visibleSections.length === 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111B2E] p-6 text-xs text-slate-600 dark:text-slate-400">
              No sections flagged for fallback or failure.
            </div>
          )}

          {visibleSections.map((num) => {
            const sec = sections[num] as { title?: string; meta?: ReportSectionMeta } | undefined;
            const title = sec?.title ?? FALLBACK_TITLES[num];
            const meta = sec?.meta;
            const isExpanded = expandedSections.has(num);
            const Icon = SECTION_ICONS[num];

            return (
              <section
                key={num}
                id={`report-section-${num}`}
                aria-labelledby={`report-section-heading-${num}`}
                className={`rounded-xl border transition-colors shadow-xs dark:shadow-none scroll-mt-24 ${
                  meta?.affectedByFailure
                    ? "border-rose-300 dark:border-rose-500/45 bg-white dark:bg-[#111B2E]"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111B2E]"
                }`}
              >
                {/* Section Toggle Header */}
                <button
                  type="button"
                  onClick={() => toggleSection(num)}
                  aria-expanded={isExpanded}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/30 rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#0B1221] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 text-[#176B50] dark:text-[#C9A45C]">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                          SECTION {String(num).padStart(2, "0")}
                        </span>
                        {meta && (
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getProvenanceBadgeClasses(
                              meta.provenanceType
                            )}`}
                          >
                            {meta.provenanceLabel}
                          </span>
                        )}
                      </div>
                      <h3
                        id={`report-section-heading-${num}`}
                        className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
                      >
                        {title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-slate-400">
                    <span className="hidden sm:inline text-[11px] font-medium">
                      {isExpanded ? "Collapse" : "Expand"}
                    </span>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-4">
                    {/* Provenance, Contributing Agents & Upstream Dependency Strip */}
                    {meta && (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] p-3.5 space-y-2 text-xs">
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          <span className="font-semibold text-slate-900 dark:text-white">Purpose:</span>{" "}
                          {meta.purpose}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Contributing Agents:
                            </span>{" "}
                            {meta.contributingAgents.length > 0
                              ? meta.contributingAgents.join(", ")
                              : "Deterministic Engine Only (No AI Agent)"}
                            {meta.includesDeterministicCalculation && meta.contributingAgents.length > 0
                              ? " + Deterministic Calculations"
                              : ""}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Dependencies:
                            </span>{" "}
                            {meta.dependencies.join(" · ") || "Student profile"}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Upstream Inputs:
                            </span>{" "}
                            {meta.upstreamInputs.join(" · ")}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Sources:
                            </span>{" "}
                            {meta.sources.join(" · ")}
                          </div>
                        </div>

                        {meta.statusNote && (
                          <div
                            className={`mt-2 rounded-md border p-2.5 text-[11px] flex items-start gap-2 ${
                              meta.affectedByFailure
                                ? "border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200"
                                : "border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200"
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{meta.statusNote}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Section-Specific Rich Body */}
                    {renderSectionBody(num, sections, onSelectTargetCareer)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function renderSectionBody(
  num: SectionNumber,
  sections: ConsolidatedReportSections,
  onSelectTargetCareer?: (careerId: string) => Promise<void> | void
) {
  switch (num) {
    case 1: {
      const s1 = sections[1];
      return (
        <div className="space-y-4 text-xs">
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{s1.content}</p>

          {s1.targetConflictNote && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/25 p-3 text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{s1.targetConflictNote}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.isArray(s1.keyHighlights) && s1.keyHighlights.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] p-4 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  Key Assessment Takeaways
                </div>
                <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {s1.keyHighlights.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {Array.isArray(s1.immediateNextActions) && s1.immediateNextActions.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] p-4 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">
                  Immediate Next Priorities (Week 1)
                </div>
                <ul className="space-y-2">
                  {s1.immediateNextActions.map((act, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2 text-slate-700 dark:text-slate-300"
                    >
                      <span>• {act.task}</span>
                      <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 shrink-0">
                        {act.timeCommitment}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      );
    }

    case 2: {
      const s2 = sections[2];
      const snap = s2.profileSnapshot;
      if (!s2.data) {
        return (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 p-4 text-xs text-rose-900 dark:text-rose-200">
            Profile Analyst failed to return structured profile analysis for this run.
          </div>
        );
      }
      return (
        <div className="space-y-4 text-xs">
          {snap && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221]">
                <div className="text-[10px] uppercase text-slate-500">Student</div>
                <div className="font-semibold text-slate-900 dark:text-white truncate">{snap.fullName}</div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221]">
                <div className="text-[10px] uppercase text-slate-500">Stage &amp; Year</div>
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {snap.careerStage} ({snap.academicYearLabel})
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221]">
                <div className="text-[10px] uppercase text-slate-500">Study Budget</div>
                <div className="font-semibold text-slate-900 dark:text-white font-mono">
                  {snap.weeklyHoursAvailable} hrs/wk
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221]">
                <div className="text-[10px] uppercase text-slate-500">Analyst Confidence</div>
                <div className="font-semibold text-slate-900 dark:text-white font-mono">
                  {Math.round(s2.data.confidenceScore * 100)}%
                </div>
              </div>
            </div>
          )}
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{s2.data.profileSummary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-semibold text-slate-900 dark:text-white">Interest Clusters</div>
              <div className="flex flex-wrap gap-1.5">
                {s2.data.interestClusters.map((cluster, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[11px]"
                  >
                    {cluster}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-semibold text-slate-900 dark:text-white">Working Style Preferences</div>
              <div className="flex flex-wrap gap-1.5">
                {s2.data.workingStylePreferences.map((pref, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[11px]"
                  >
                    {pref}
                  </span>
                ))}
              </div>
            </div>
          </div>
          {s2.data.missingInformation.length > 0 && (
            <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200">
              <span className="font-semibold">Missing Baseline Evidence: </span>
              {s2.data.missingInformation.join(" · ")}
            </div>
          )}
        </div>
      );
    }

    case 3: {
      const s3 = sections[3];
      return (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/15 space-y-2">
              <div className="font-bold text-emerald-900 dark:text-emerald-300">
                Identified Strengths ({s3.strengths.length})
              </div>
              {s3.strengths.length > 0 ? (
                <ul className="space-y-1 text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {s3.strengths.map((str, i) => (
                    <li key={i}>{str}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500">No strengths data returned.</p>
              )}
            </div>

            <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/15 space-y-2">
              <div className="font-bold text-amber-900 dark:text-amber-300">
                Development Areas ({s3.developmentAreas.length})
              </div>
              {s3.developmentAreas.length > 0 ? (
                <ul className="space-y-1 text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {s3.developmentAreas.map((area, i) => (
                    <li key={i}>{area}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500">No development areas returned.</p>
              )}
            </div>
          </div>

          {s3.ratedSkillsSummary && (
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-semibold text-slate-900 dark:text-white">
                Self-Rated Technical Baseline
              </div>
              <div className="text-slate-700 dark:text-slate-300">
                <strong>Intermediate:</strong>{" "}
                {s3.ratedSkillsSummary.intermediate.join(", ") || "None rated intermediate yet"} ·{" "}
                <strong>Beginner:</strong>{" "}
                {s3.ratedSkillsSummary.beginner.join(", ") || "None rated beginner"} ·{" "}
                <strong>Unrated:</strong> {s3.ratedSkillsSummary.unratedCount} skill(s)
              </div>
            </div>
          )}
        </div>
      );
    }

    case 4: {
      const s4 = sections[4];
      const recs = Array.isArray(s4.recommendations) ? s4.recommendations : [];
      if (recs.length === 0) {
        return (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 p-4 text-xs text-rose-900 dark:text-rose-200">
            {s4.methodologyNote || "Career Strategist did not return ranked career tracks."}
          </div>
        );
      }
      return (
        <div className="space-y-3 text-xs">
          {s4.methodologyNote && (
            <p className="text-slate-600 dark:text-slate-400 italic">{s4.methodologyNote}</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recs.map((rec: any, index: number) => {
              const isTarget = rec.careerId === s4.activeTargetCareerId;
              return (
                <div
                  key={rec.careerId}
                  className={`p-4 rounded-xl border space-y-2 ${
                    isTarget
                      ? "border-[#176B50]/60 bg-emerald-50/50 dark:bg-[#176B50]/15"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-slate-500">#{index + 1}</span>
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {rec.title}
                        </span>
                        {isTarget && (
                          <span className="px-2 py-0.5 rounded bg-[#176B50] text-white text-[10px] font-semibold">
                            Active Target
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Sector: {rec.sector}
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#176B50] dark:text-emerald-400 shrink-0">
                      {rec.matchScore}%
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {rec.fitExplanation}
                  </p>
                  {Array.isArray(rec.requiredQualifications) && rec.requiredQualifications.length > 0 && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      <strong>Prerequisites:</strong> {rec.requiredQualifications.join(", ")}
                    </div>
                  )}
                  {!isTarget && onSelectTargetCareer && (
                    <button
                      type="button"
                      onClick={() => void onSelectTargetCareer(rec.careerId)}
                      className="text-[11px] font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      Set as Active Target Career
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 5: {
      const s5 = sections[5];
      const detailedFits = Array.isArray(s5.detailedFits) ? s5.detailedFits : [];
      return (
        <div className="space-y-3 text-xs">
          {s5.targetVsTopRecommendationConflict && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/25 p-3 text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{s5.targetVsTopRecommendationConflict}</span>
            </div>
          )}
          {detailedFits.length > 0 ? (
            <div className="space-y-3">
              {detailedFits.map((fit) => (
                <div
                  key={fit.careerId}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {fit.title} {fit.isActiveTarget ? "(Active Target)" : ""}
                    </span>
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {fit.matchScore}% alignment
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{fit.fitExplanation}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                    <div>
                      <span className="font-semibold text-amber-800 dark:text-amber-300">Challenges / Trade-offs: </span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {[...fit.challenges, ...(fit.honestTradeOff ? [fit.honestTradeOff] : [])].join("; ")}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Related Alternatives: </span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {fit.alternatives.join(", ") || "None listed"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
              {s5.explanations.map((exp, idx) => (
                <li key={idx}>{exp}</li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    case 6: {
      const s6 = sections[6];
      const categories = Array.isArray(s6.categories) ? s6.categories : [];
      const missingEvidence = Array.isArray(s6.missingEvidence) ? s6.missingEvidence : [];
      return (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-violet-200 dark:border-violet-500/35 bg-violet-50/70 dark:bg-violet-950/20">
            <div className="space-y-1 max-w-2xl">
              <div className="font-bold text-slate-900 dark:text-white">
                {s6.targetCareerTitle ?? "Target Career"} Readiness Score
              </div>
              <p className="text-slate-700 dark:text-slate-300">{s6.rationale}</p>
            </div>
            <div className="text-3xl font-mono font-bold text-violet-700 dark:text-violet-300 tabular-nums">
              {s6.score}/100
            </div>
          </div>

          {categories.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.key}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{cat.title}</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {cat.score}% (wt {Math.round(cat.weight * 100)}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#3B82F6]"
                      style={{ width: `${cat.score}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{cat.statusText}</span>
                    <span className="font-mono">+{cat.weightedScore} pts</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {missingEvidence.length > 0 && (
            <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/20 space-y-1">
              <div className="font-semibold text-amber-900 dark:text-amber-300">
                Missing Readiness Evidence
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-amber-900/90 dark:text-amber-200/90">
                {missingEvidence.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }

    case 7: {
      const s7 = sections[7];
      const trackPath = s7.activeTrackPathway;
      if (!trackPath) {
        return (
          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
            {s7.pathways.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        );
      }
      return (
        <div className="space-y-4 text-xs">
          {trackPath.stageGuidance && (
            <div className="p-4 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/20 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">
                Stage-Specific Pathway ({trackPath.stageGuidance.stageName})
              </div>
              <p className="text-slate-700 dark:text-slate-300">
                {trackPath.stageGuidance.recommendedPathway}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                <strong>Immediate Focus:</strong> {trackPath.stageGuidance.immediateFocus}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Education Progression ({trackPath.targetCareerTitle})
              </div>
              <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {trackPath.educationPathway.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <div className="pt-1 text-[11px] text-slate-600 dark:text-slate-400">
                <strong>Qualifications:</strong> {trackPath.requiredQualifications.join(", ")}
              </div>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Private, Government &amp; Alternative Tracks
              </div>
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">Private Sector Roles: </span>
                <span className="text-slate-600 dark:text-slate-400">
                  {trackPath.privateOpportunities.join(", ")}
                </span>
              </div>
              {trackPath.governmentOpportunities.length > 0 && (
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Govt / Public Sector: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {trackPath.governmentOpportunities.join(", ")}
                  </span>
                </div>
              )}
              {trackPath.officialExams.length > 0 && (
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Relevant Exams: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {trackPath.officialExams.join(", ")}
                  </span>
                </div>
              )}
              {(trackPath.alternativeCareers.length > 0 || s7.strategistAlternatives.length > 0) && (
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Adjacent Career Paths: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {Array.from(
                      new Set([...trackPath.alternativeCareers, ...s7.strategistAlternatives])
                    ).join(", ")}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    case 8: {
      const s8 = sections[8];
      if (!s8.roadmap) {
        return (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 p-4 text-xs text-rose-900 dark:text-rose-200">
            Roadmap Architect failed to generate a phased roadmap for this assessment.
          </div>
        );
      }
      const horizons = [
        { label: "Short-Term", data: s8.roadmap.shortTerm },
        { label: "Medium-Term", data: s8.roadmap.mediumTerm },
        { label: "Long-Term", data: s8.roadmap.longTerm },
      ];
      return (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {horizons.map((h) => (
              <div
                key={h.label}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{h.label}</span>
                  <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                    {h.data.timeframe}
                  </span>
                </div>
                <div className="space-y-2">
                  {h.data.milestones.map((m, idx) => (
                    <div key={idx} className="space-y-0.5 border-t border-slate-200 dark:border-slate-800 pt-2">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{m.title}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        Criteria: {m.criteria}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {s8.roadmap.dependencies.length > 0 && (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] text-slate-700 dark:text-slate-300">
              <strong>Key Execution Dependencies:</strong> {s8.roadmap.dependencies.join(" · ")}
            </div>
          )}
        </div>
      );
    }

    case 9: {
      const s9 = sections[9];
      if (!s9.skillGaps) {
        return (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 p-4 text-xs text-rose-900 dark:text-rose-200">
            Skill Coach failed to generate a skill-gap audit for this assessment.
          </div>
        );
      }
      return (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900 dark:text-white">Priority Skills Next:</span>
            {s9.skillGaps.prioritySkills.map((sk, idx) => (
              <span
                key={idx}
                className="px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-medium"
              >
                {sk}
              </span>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-100 dark:bg-[#0B1221] text-[11px] uppercase text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2">Skill</th>
                  <th className="px-3 py-2">Current Level</th>
                  <th className="px-3 py-2">Target Level</th>
                  <th className="px-3 py-2">Gap Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {s9.skillGaps.currentVsRequired.map((row, idx) => (
                  <tr key={idx} className="bg-white dark:bg-[#111B2E]">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                      {row.skillName}
                    </td>
                    <td className="px-3 py-2 capitalize text-slate-600 dark:text-slate-300">
                      {row.currentLevel}
                    </td>
                    <td className="px-3 py-2 capitalize text-slate-600 dark:text-slate-300">
                      {row.targetLevel}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          row.gap
                            ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                            : "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                        }`}
                      >
                        {row.gap ? "Gap to Close" : "On Track"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    case 10: {
      const s10 = sections[10];
      const resources = Array.isArray(s10.curatedResources) ? s10.curatedResources : [];
      return (
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                Sequenced Learning Progression
              </span>
              {typeof s10.weeklyHoursBudget === "number" && (
                <span className="font-mono text-[11px] text-slate-500">
                  Budget: {s10.weeklyHoursBudget} hrs/wk
                </span>
              )}
            </div>
            {s10.learningSequence.length > 0 ? (
              <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {s10.learningSequence.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            ) : (
              <p className="text-amber-700 dark:text-amber-300">
                Skill Coach learning sequence unavailable; consult verified catalog resources below.
              </p>
            )}
          </div>

          {resources.length > 0 && (
            <div className="space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Verified Curated Learning Resources ({resources.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {resources.map((res) => (
                  <a
                    key={res.id}
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] hover:border-[#3B82F6] transition-colors space-y-1 block"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{res.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{res.description}</p>
                    <div className="text-[10px] font-mono text-slate-500">
                      {res.provider} · {res.level} · {res.cost}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    case 11: {
      const s11 = sections[11];
      const portfolioGuidance = Array.isArray(s11.portfolioGuidance) ? s11.portfolioGuidance : [];
      const starterProjects = Array.isArray(s11.catalogStarterProjects) ? s11.catalogStarterProjects : [];
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                AI-Recommended Portfolio Projects
              </div>
              {s11.projects.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  {s11.projects.map((p, idx) => (
                    <li key={idx}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500">No Skill Coach projects returned for this run.</p>
              )}
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Portfolio Presentation Standards &amp; Benchmarks
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {[...portfolioGuidance, ...starterProjects].map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      );
    }

    case 12:
    case 13: {
      const list = num === 12 ? sections[12].opportunities : sections[13].scholarships;
      const notice = num === 12 ? sections[12].emptyNotice : sections[13].emptyNotice;
      const retrievalStatus =
        num === 12 ? sections[12].liveRetrievalStatus : sections[13].liveRetrievalStatus;
      return (
        <div className="space-y-3 text-xs">
          {retrievalStatus && (
            <p className="text-slate-600 dark:text-slate-400">{retrievalStatus}</p>
          )}
          {notice && (
            <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200">
              {notice}
            </div>
          )}
          {Array.isArray(list) && list.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {list.map((opp: any) => (
                <div
                  key={opp.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{opp.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                        opp.verificationStatus === "verified"
                          ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                          : opp.verificationStatus === "unverified"
                            ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                            : "bg-purple-500/20 text-purple-800 dark:text-purple-200"
                      }`}
                    >
                      {opp.verificationStatus === "verified"
                        ? "Verified"
                        : opp.verificationStatus === "unverified"
                          ? "Unverified"
                          : "Sample"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">{opp.description}</p>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    Organizer: {opp.organizer ?? "Not confirmed"} · Category: {opp.category} · Deadline:{" "}
                    {opp.deadline ?? "Not confirmed"}
                  </div>
                  {opp.officialDirectUrl && (
                    <a
                      href={opp.officialDirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3B82F6] hover:underline"
                    >
                      <span>Official Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 14: {
      const s14 = sections[14];
      if (!s14.identity) {
        return (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 p-4 text-xs text-rose-900 dark:text-rose-200">
            Identity Coach failed to generate professional identity recommendations.
          </div>
        );
      }
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1">
            <div className="text-[10px] uppercase font-semibold text-slate-500">
              Suggested LinkedIn Headline
            </div>
            <div className="font-bold text-sm text-slate-900 dark:text-white">
              {s14.identity.linkedInHeadline}
            </div>
          </div>
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1">
            <div className="text-[10px] uppercase font-semibold text-slate-500">
              Professional Introduction Draft
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {s14.identity.professionalIntroduction}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">Resume Improvements</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {s14.identity.resumeRecommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">Interview Priorities</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {s14.identity.interviewPriorities.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      );
    }

    case 15: {
      const s15 = sections[15];
      if (!s15.actionPlan) {
        return (
          <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 p-4 text-xs text-rose-900 dark:text-rose-200">
            Action Planner failed to generate your weekly action plan.
          </div>
        );
      }
      return (
        <div className="space-y-4 text-xs">
          <div className="space-y-2">
            <div className="font-bold text-slate-900 dark:text-white">
              First 7 Days ({s15.weeklyHoursAvailable ?? 10} hrs/wk budget)
            </div>
            <div className="space-y-2">
              {s15.actionPlan.firstWeekPlan.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                        item.priority === "high"
                          ? "bg-rose-500/20 text-rose-800 dark:text-rose-300"
                          : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {item.priority}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">{item.task}</span>
                  </div>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    {item.timeCommitment}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {s15.actionPlan.weeklyTasks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {s15.actionPlan.weeklyTasks.map((wk) => (
                <div
                  key={wk.week}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5"
                >
                  <div className="font-bold text-slate-900 dark:text-white">
                    Week {wk.week}: {wk.focus}
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                    {wk.tasks.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 16: {
      const s16 = sections[16];
      const detailed = Array.isArray(s16.detailedMilestones) ? s16.detailedMilestones : [];
      const monthly = Array.isArray(s16.monthlyPriorities) ? s16.monthlyPriorities : [];
      return (
        <div className="space-y-4 text-xs">
          {s16.twelveMonthGoal && (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221]">
              <span className="font-semibold text-slate-900 dark:text-white">12-Month Goal Alignment: </span>
              <span className="text-slate-700 dark:text-slate-300">{s16.twelveMonthGoal}</span>
            </div>
          )}

          {detailed.length > 0 ? (
            <div className="space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">
                Strategic Checkpoints ({s16.timeframe ?? "Months 7 - 12"})
              </div>
              {detailed.map((m, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{m.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        m.completed
                          ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {m.completed ? "Completed" : "Upcoming"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Completion Criteria: {m.criteria}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {s16.milestones.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          )}

          {monthly.length > 0 && (
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">Monthly Execution Priorities</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {monthly.map((mp, idx) => (
                  <li key={idx}>{mp}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }

    case 17: {
      const s17 = sections[17];
      const assumptions = Array.isArray(s17.assumptions) ? s17.assumptions : [];
      const tradeOffs = Array.isArray(s17.tradeOffs) ? s17.tradeOffs : [];
      const conflicts = Array.isArray(s17.unresolvedConflicts) ? s17.unresolvedConflicts : [];
      const dataSources = Array.isArray(s17.dataSources) ? s17.dataSources : [];
      const failureImpacts = Array.isArray(s17.affectedSectionsByFailure)
        ? s17.affectedSectionsByFailure
        : [];
      const fallbackImpacts = Array.isArray(s17.affectedSectionsByFallback)
        ? s17.affectedSectionsByFallback
        : [];

      return (
        <div className="space-y-4 text-xs">
          {failureImpacts.length > 0 && (
            <div className="p-4 rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/25 space-y-2">
              <div className="font-bold text-rose-900 dark:text-rose-200">
                Agent Failures &amp; Affected Report Sections
              </div>
              <ul className="space-y-1.5 text-rose-900/90 dark:text-rose-200/90">
                {failureImpacts.map((f) => (
                  <li key={f.agentId}>
                    <strong>{f.agentId}</strong>: {f.reason} → Affected sections:{" "}
                    <span className="font-mono">
                      {f.affectedSectionNumbers.map((n) => `#${n}`).join(", ") || "None"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {fallbackImpacts.length > 0 && (
            <div className="p-4 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/20 space-y-2">
              <div className="font-bold text-amber-900 dark:text-amber-200">
                Deterministic Rule-Based Fallbacks Active (Not AI-Generated)
              </div>
              <ul className="space-y-1 text-amber-900/90 dark:text-amber-200/90">
                {fallbackImpacts.map((fb) => (
                  <li key={fb.agentId}>
                    <strong>{fb.agentId}</strong> ({fb.source}) → Affected sections:{" "}
                    <span className="font-mono">
                      {fb.affectedSectionNumbers.map((n) => `#${n}`).join(", ") || "None"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {conflicts.length > 0 && (
            <div className="p-4 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20 space-y-1.5">
              <div className="font-bold text-amber-900 dark:text-amber-200">
                Unresolved Conflicts &amp; Divergences
              </div>
              <ul className="list-disc pl-4 space-y-1 text-amber-900/90 dark:text-amber-200/90">
                {conflicts.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {assumptions.length > 0 && (
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">Analytical Assumptions</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                  {assumptions.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1221] space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-white">
                Key Limitations &amp; Career Trade-Offs
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                {[...tradeOffs, ...s17.limitations].map((l, idx) => (
                  <li key={idx}>{l}</li>
                ))}
              </ul>
            </div>
          </div>

          {dataSources.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 dark:bg-[#0B1221] text-[11px] uppercase text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Source Category</th>
                    <th className="px-3 py-2">Detail</th>
                    <th className="px-3 py-2">Verification Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {dataSources.map((src, idx) => (
                    <tr key={idx} className="bg-white dark:bg-[#111B2E]">
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                        {src.category}
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{src.detail}</td>
                      <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                        {src.verificationNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }
  }
}
