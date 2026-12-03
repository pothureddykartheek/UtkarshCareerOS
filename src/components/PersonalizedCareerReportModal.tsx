import { useState } from "react";
import {
  Award,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  GraduationCap,
  Landmark,
  Layers,
  Printer,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { getCareerTrackById } from "../data/careerCatalog.ts";
import { GOVERNMENT_RECRUITMENT_CATALOG } from "../data/governmentRecruitmentCatalog.ts";
import { CAREER_STAGE_LABELS } from "../domain/types.ts";
import { generateNextBestActions, computeCareerReadinessScore } from "../domain/careerIntelligence.ts";
import { checkOutputStaleness, formatAcademicYearLabel } from "../domain/profileSync.ts";

export interface PersonalizedCareerReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PersonalizedCareerReportModal({
  isOpen,
  onClose,
}: PersonalizedCareerReportModalProps) {
  const {
    profile,
    toggleShortlistCareer,
    pinTargetCareer,
    targetCareerTitle,
    authoritativeTargetCareerTitle,
  } = useCareerOS();

  const recommendations = profile.discoveryOutputs.recommendations;

  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const stage = profile.careerStage || "undergraduate";
  const stageLabel = CAREER_STAGE_LABELS[stage];
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);
  const readiness = computeCareerReadinessScore(profile);
  const actions = generateNextBestActions(profile);
  const recStaleness = checkOutputStaleness(
    profile.discoveryOutputs.recommendationMeta,
    profile,
    { fallbackDirty: profile.discoveryOutputs.profileDirtySinceLastRecommend }
  );

  function handlePrintPdf() {
    window.print();
  }

  function handleDownloadJson() {
    const reportData = {
      reportTitle: "CareerOS Personalized Career Exploration Report",
      generatedAt: new Date().toISOString(),
      studentIdentity: {
        fullName: profile.identity.fullName,
        careerStage: stageLabel,
        academicYear: academicYearLabel,
        degreeProgram: profile.identity.degreeProgram,
        branch: profile.identity.branch,
        weeklyHoursAvailable: profile.identity.weeklyHoursAvailable,
      },
      discoveryTraits: {
        favoriteSubjects: profile.discoveryTraits.favoriteSubjects,
        dislikedSubjects: profile.discoveryTraits.dislikedSubjects || [],
        naturalActivities: profile.discoveryTraits.naturalActivities,
        selfStrengths: profile.discoveryTraits.selfStrengths || [],
        workStylePreference: profile.discoveryTraits.workStylePreference,
        workingEnvironments: profile.discoveryTraits.workingEnvironments || [],
        careerPriorities: profile.discoveryTraits.careerPriorities || [],
        twelveMonthGoal: profile.discoveryTraits.twelveMonthGoal,
      },
      readinessScore: readiness.overallScore,
      targetCareer: authoritativeTargetCareerTitle || targetCareerTitle || "Not yet set",
      shortlistedCareers: profile.careerState.shortlistedCareerIds,
      topRecommendations: recommendations.map((rec: any) => {
        const trk = getCareerTrackById(rec.careerId);
        return {
          careerId: rec.careerId,
          title: trk?.title || rec.careerId,
          sector: rec.sector || trk?.sector,
          pathwayType: rec.pathwayType || trk?.pathwayType,
          matchScore: rec.matchScore,
          whyItFits: rec.whyItFits,
          requiredQualifications: rec.requiredQualifications || trk?.requiredQualifications,
          keySkills: trk?.coreSkills.map((s) => s.name),
          challenges: trk?.honestTradeOff,
        };
      }),
      nextBestActions: actions.map((a) => ({
        title: a.title,
        reason: a.reason,
        estimatedHours: a.estimatedHours,
      })),
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `CareerOS_Exploration_Report_${profile.identity.fullName.replace(/\s+/g, "_") || "Student"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-800 bg-[#0B1221] text-slate-200 shadow-2xl space-y-6 p-6 sm:p-10 print:max-h-none print:shadow-none print:border-none print:bg-white print:text-black">
        {/* Modal Controls - Hidden during Print */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 print:hidden">
          <div className="flex items-center gap-2 text-xs text-[#8B5CF6] font-semibold">
            <Compass className="w-4 h-4" />
            <span>CareerOS 3.1 · Personalized Exploration Dossier</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#17233B] hover:bg-slate-800 text-xs font-medium text-white transition-colors cursor-pointer"
              title="Print or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Print / PDF Report</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#17233B] hover:bg-slate-800 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>{copied ? "Downloaded" : "Export JSON"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close report modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 1. Executive Header */}
        <header className="space-y-3 border-b border-slate-800 pb-6 print:border-black">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-mono font-bold text-[#3B82F6] uppercase tracking-wider">
                Personalized Career Exploration Report
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight print:text-black">
                {profile.identity.fullName || "Aspiring Career Explorer"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 print:text-gray-700">
                Stage: <strong className="text-white print:text-black">{stageLabel}</strong> ({academicYearLabel}) ·{" "}
                {profile.identity.degreeProgram} ({profile.identity.branch}) · Weekly Budget:{" "}
                <span className="font-mono">{profile.identity.weeklyHoursAvailable} hrs/wk</span>
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0 bg-[#111B2E] p-3 rounded-xl border border-slate-800 print:bg-gray-100 print:border-gray-300">
              <div className="text-[10px] text-slate-400 print:text-gray-600 uppercase font-bold">
                Career Readiness Index
              </div>
              <div className="text-2xl font-bold font-mono text-[#3B82F6] print:text-black">
                {readiness.overallScore}/100
              </div>
              <div className="text-[10px] text-emerald-400 print:text-green-800 font-medium">
                Target: {authoritativeTargetCareerTitle}
              </div>
            </div>
          </div>
        </header>

        {/* 2. User Profile & Discovery Intake Summary */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 print:text-black">
            <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
            <span>Profile Context &amp; Discovered Traits</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-800 bg-[#111B2E] space-y-1.5 print:bg-gray-50 print:border-gray-300">
              <span className="text-[11px] font-semibold text-slate-400 print:text-gray-700">
                Favourite Subjects &amp; Domains
              </span>
              <div className="font-medium text-white print:text-black">
                {profile.discoveryTraits.favoriteSubjects.join(", ") || "General Sciences"}
              </div>
              {profile.discoveryTraits.dislikedSubjects && profile.discoveryTraits.dislikedSubjects.length > 0 && (
                <div className="text-[10px] text-amber-400/90 print:text-amber-700">
                  Avoid / Disliked: {profile.discoveryTraits.dislikedSubjects.join(", ")}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl border border-slate-800 bg-[#111B2E] space-y-1.5 print:bg-gray-50 print:border-gray-300">
              <span className="text-[11px] font-semibold text-slate-400 print:text-gray-700">
                Self-Identified Strengths &amp; Activities
              </span>
              <div className="font-medium text-white print:text-black">
                {profile.discoveryTraits.naturalActivities.concat(profile.discoveryTraits.selfStrengths || []).join(", ") ||
                  "Problem solving, Analytical thinking"}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-800 bg-[#111B2E] space-y-1.5 print:bg-gray-50 print:border-gray-300">
              <span className="text-[11px] font-semibold text-slate-400 print:text-gray-700">
                Environment &amp; 12-Month Goal
              </span>
              <div className="font-medium text-white print:text-black">
                {profile.discoveryTraits.twelveMonthGoal}
              </div>
              {profile.discoveryTraits.careerPriorities && profile.discoveryTraits.careerPriorities.length > 0 && (
                <div className="text-[10px] text-emerald-400 print:text-green-700">
                  Priorities: {profile.discoveryTraits.careerPriorities.join(", ")}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Top Career Recommendations */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 print:text-black">
            <Award className="w-4 h-4 text-[#3B82F6]" />
            <span>Top Multi-Sector Career Matches</span>
          </h2>

          {recStaleness.isStale && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200 print:bg-amber-50 print:text-amber-900">
              <strong>Note:</strong> {recStaleness.reason || "Profile changed since these recommendations were generated."} Close this modal and click Refresh Matches to regenerate.
            </div>
          )}

          <div className="space-y-4">
            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-400">
                No active recommendations generated yet. Complete the questionnaire and click &quot;Generate Recommendations&quot;.
              </p>
            ) : (
              recommendations.map((rec: any, index: number) => {
                const trk = getCareerTrackById(rec.careerId);
                const pathwayType = rec.pathwayType || trk?.pathwayType || "both";
                const isShortlisted = profile.careerState.shortlistedCareerIds.includes(rec.careerId);

                return (
                  <div
                    key={rec.careerId}
                    className="p-4 sm:p-5 rounded-xl border border-slate-800 bg-[#111B2E] space-y-3 print:bg-white print:border-gray-400"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3 print:border-gray-200">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 print:bg-gray-200 print:text-black">
                            #{index + 1}
                          </span>
                          <span className="text-xs font-semibold text-[#8B5CF6] uppercase">
                            {rec.sector || trk?.sector || "Multi-Sector"}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 capitalize">
                            {pathwayType} Sector
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-white print:text-black">
                          {trk?.title || rec.careerId}
                        </h3>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 uppercase font-medium">
                            Interest Alignment
                          </span>
                          <div className="text-xl font-bold font-mono text-[#3B82F6] print:text-blue-700">
                            {rec.matchScore}%
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 print:hidden">
                          <button
                            type="button"
                            onClick={() => toggleShortlistCareer(rec.careerId)}
                            className="px-2.5 py-1 rounded text-xs border border-slate-700 bg-slate-800 hover:text-white transition-colors cursor-pointer"
                          >
                            {isShortlisted ? "Shortlisted" : "+ Shortlist"}
                          </button>
                          <button
                            type="button"
                            onClick={() => pinTargetCareer(rec.careerId)}
                            className="px-2.5 py-1 rounded text-xs bg-[#3B82F6] text-white hover:bg-blue-500 transition-colors cursor-pointer"
                          >
                            Set Target
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Fit Rationale */}
                    <div className="space-y-1.5 text-xs text-slate-300 print:text-gray-800">
                      <span className="font-semibold text-white print:text-black">
                        Why this matches your profile:
                      </span>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {rec.whyItFits.map((reason: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Qualifications & Trade-offs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 print:bg-gray-50 print:border-gray-200">
                        <span className="font-semibold text-slate-300 print:text-black">
                          Required Qualifications:
                        </span>
                        <p className="text-slate-400 print:text-gray-700 mt-0.5">
                          {(rec.requiredQualifications || trk?.requiredQualifications || [
                            "Undergraduate degree or equivalent",
                          ]).join(" · ")}
                        </p>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 print:bg-gray-50 print:border-gray-200">
                        <span className="font-semibold text-slate-300 print:text-black">
                          Trade-off / Challenge:
                        </span>
                        <p className="text-slate-400 print:text-gray-700 mt-0.5">
                          {trk?.honestTradeOff || "Demands consistent preparation and disciplined study."}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* 4. Government versus Private Pathways Comparative Overview */}
        <section className="space-y-3 border-t border-slate-800 pt-6 print:border-gray-300">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 print:text-black">
            <Landmark className="w-4 h-4 text-amber-400" />
            <span>Government versus Private Sector Pathway Intelligence</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-2 print:bg-white print:border-gray-300">
              <h3 className="font-semibold text-amber-300 print:text-amber-800 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5" />
                <span>Government &amp; Public Sector Opportunities</span>
              </h3>
              <p className="text-slate-300 print:text-gray-700 leading-relaxed">
                Positions offer high constitutional authority, job security, public welfare influence, and national impact. Selected via verified public recruitment examinations (e.g. UPSC CSE, ESE, SSC CGL, RBI Grade B, Defence NDA/CDS).
              </p>
              <div className="text-[11px] text-amber-400 print:text-amber-700">
                *Verified official exam criteria linked directly to official recruitment gazettes (upsc.gov.in, ssc.nic.in, rbi.org.in).
              </div>
            </div>

            <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-500/5 space-y-2 print:bg-white print:border-gray-300">
              <h3 className="font-semibold text-blue-300 print:text-blue-800 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5" />
                <span>Private Corporate &amp; Startup Industry</span>
              </h3>
              <p className="text-slate-300 print:text-gray-700 leading-relaxed">
                Roles prioritize rapid product cycles, high variable compensation, global technology exposure, and meritocratic promotions. Selected through portfolios, technical interviews, case studies, and corporate internships.
              </p>
              <div className="text-[11px] text-blue-400 print:text-blue-700">
                *Continuous learning curve with quarterly execution milestones and market adaptability.
              </div>
            </div>
          </div>
        </section>

        {/* 5. Next Best Actions Roadmap */}
        <section className="space-y-3 border-t border-slate-800 pt-6 print:border-gray-300">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 print:text-black">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>Recommended Next Best Actions for Your Stage</span>
          </h2>

          <div className="space-y-2 text-xs">
            {actions.map((act) => (
              <div
                key={act.id}
                className="flex items-start justify-between gap-3 p-3 rounded-lg border border-slate-800 bg-[#111B2E] print:bg-gray-50 print:border-gray-200"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-white print:text-black">{act.title}</div>
                  <div className="text-slate-400 print:text-gray-600">{act.reason}</div>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-emerald-400 print:text-green-800 font-medium">
                  ~{act.estimatedHours} hrs
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Footer Note */}
        <footer className="pt-4 border-t border-slate-800 text-[11px] text-slate-500 print:text-gray-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>CareerOS 3.1 Interest-Based Discovery Engine · Grounded in official catalogs</span>
          <span>Confidential Personal Exploration Report · Generated {new Date().toLocaleDateString()}</span>
        </footer>
      </div>
    </div>
  );
}
