import { useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  GraduationCap,
  Landmark,
  Layers,
  Lightbulb,
  Plus,
  Shield,
  Sparkles,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { getCareerTrackById } from "../data/careerCatalog.ts";
import { GOVERNMENT_RECRUITMENT_CATALOG } from "../data/governmentRecruitmentCatalog.ts";
import type { CareerRecommendation } from "../domain/types.ts";

export interface CareerRecommendationCardProps {
  recommendation: CareerRecommendation;
  rank?: number;
}

export function CareerRecommendationCard({
  recommendation,
  rank,
}: CareerRecommendationCardProps) {
  const {
    profile,
    pinTargetCareer,
    toggleShortlistCareer,
    setActiveView,
  } = useCareerOS();

  const [expanded, setExpanded] = useState(false);

  const track = getCareerTrackById(recommendation.careerId);
  const isPinned = profile.careerState.targetCareerId === recommendation.careerId;
  const isShortlisted = profile.careerState.shortlistedCareerIds.includes(recommendation.careerId);

  // Link any associated government recruitment pathways
  const relatedGovtExams = GOVERNMENT_RECRUITMENT_CATALOG.filter(
    (govt) =>
      govt.relatedCareerIds.includes(recommendation.careerId) ||
      (track?.officialExams || []).some((ex) => govt.name.toLowerCase().includes(ex.toLowerCase()))
  );

  const pathwayType = recommendation.pathwayType || track?.pathwayType || "both";
  const sector = recommendation.sector || track?.sector || "Multi-Sector";

  return (
    <article
      className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
        isPinned
          ? "border-[#3B82F6] bg-[#111B2E] shadow-lg shadow-[#3B82F6]/10"
          : "border-slate-800 bg-[#0F172A] hover:border-slate-700"
      }`}
    >
      {/* Top Header */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {typeof rank === "number" && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-800 text-slate-300">
                  #{rank} Match
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[#8B5CF6]">
                {sector}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-medium border flex items-center gap-1 ${
                  pathwayType === "government"
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                    : pathwayType === "private"
                    ? "bg-blue-500/10 border-blue-500/30 text-blue-300"
                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                }`}
              >
                {pathwayType === "government" ? (
                  <Landmark className="w-3 h-3" />
                ) : pathwayType === "private" ? (
                  <Briefcase className="w-3 h-3" />
                ) : (
                  <Layers className="w-3 h-3" />
                )}
                <span className="capitalize">{pathwayType} Sector Pathway</span>
              </span>

              {track?.beginnerFriendly && (
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-300">
                  Beginner Friendly
                </span>
              )}
            </div>

            <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <span>{track?.title || recommendation.careerId}</span>
              {isPinned && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                  <Star className="w-3 h-3 fill-emerald-300" />
                  Primary Target
                </span>
              )}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              {track?.summary || track?.tagline || recommendation.fitSummary}
            </p>
          </div>

          {/* Transparent Match Alignment Indicator */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0 bg-slate-900/80 px-4 py-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              Interest Fit
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold font-mono text-[#3B82F6]">
                {recommendation.matchScore}%
              </span>
            </div>
            <span className="text-[10px] text-slate-500 text-right">Alignment</span>
          </div>
        </div>

        {/* Transparent Matching Disclaimer */}
        <div className="text-[11px] text-slate-400 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80 flex items-start gap-2">
          <Lightbulb className="w-3.5 h-3.5 text-[#3B82F6] shrink-0 mt-0.5" />
          <span>
            {recommendation.scoreLimitationNote ||
              "Transparent interest-affinity indicator derived from your stated subjects, preferred tasks, and work priorities. Not a standardized aptitude measurement or job guarantee."}
          </span>
        </div>

        {/* Why this Career Fits Your Interests */}
        <div className="space-y-2 pt-1">
          <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>Why This Matches Your Profile</span>
          </h4>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
            {recommendation.whyItFits.map((reason, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 bg-[#17233B]/40 p-2.5 rounded-lg border border-slate-800/70"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Core Skills & Education Snapshot */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="bg-[#111B2E] p-3 rounded-xl border border-slate-800 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Education &amp; Qualifications</span>
            </div>
            <div className="text-xs text-slate-300 space-y-1">
              {(recommendation.requiredQualifications || track?.requiredQualifications || [
                "Undergraduate degree or equivalent in a relevant discipline",
              ])
                .slice(0, 2)
                .map((q, idx) => (
                  <p key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#3B82F6] font-bold">·</span>
                    <span>{q}</span>
                  </p>
                ))}
            </div>
          </div>

          <div className="bg-[#111B2E] p-3 rounded-xl border border-slate-800 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-400" />
              <span>Key Competencies to Develop</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(recommendation.importantSkills || track?.keySkills || track?.coreSkills.map((s) => s.name) || [])
                .slice(0, 4)
                .map((skill, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-slate-800 text-[11px] text-slate-200 border border-slate-700/60"
                  >
                    {skill}
                  </span>
                ))}
            </div>
          </div>
        </div>

        {/* Expand / Collapse Full Deep-Dive */}
        <div className="pt-1 flex items-center justify-between border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="text-xs font-medium text-[#3B82F6] hover:text-blue-400 flex items-center gap-1 cursor-pointer py-1"
          >
            <span>{expanded ? "Hide Details" : "Explore Full Pathways & Official Eligibility"}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleShortlistCareer(recommendation.careerId)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                isShortlisted
                  ? "bg-purple-500/15 border-purple-500/40 text-purple-300"
                  : "bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:border-slate-600"
              }`}
            >
              {isShortlisted ? (
                <>
                  <Check className="w-3 h-3 text-purple-300" />
                  <span>Shortlisted</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3" />
                  <span>Shortlist</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => pinTargetCareer(recommendation.careerId)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                isPinned
                  ? "bg-emerald-600 text-white hover:bg-emerald-500"
                  : "bg-[#3B82F6] text-white hover:bg-blue-500"
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>{isPinned ? "Target Set" : "Set Target Career"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Deep Dive Section */}
      {expanded && (
        <div className="bg-[#0B1221] border-t border-slate-800/90 p-5 sm:p-6 space-y-5 text-xs text-slate-300">
          {/* Government & Private Sector Pathways */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#3B82F6]" />
              <span>Government versus Private Sector Pathways</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Landmark className="w-4 h-4" />
                  <span>Public Sector / Government Avenues</span>
                </div>
                <div className="space-y-1.5 text-slate-300">
                  {(track?.governmentOpportunities || recommendation.governmentOpportunities || [
                    "Central and State government departments via standard competitive examination",
                  ]).map((gov, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      <span className="text-amber-400 font-bold">·</span>
                      <span>{gov}</span>
                    </div>
                  ))}
                </div>

                {/* Grounded Official Government Pathways */}
                {relatedGovtExams.length > 0 && (
                  <div className="pt-2 border-t border-amber-500/20 space-y-1.5">
                    <span className="text-[11px] font-semibold text-amber-200">
                      Official Recruitment Examination Portals:
                    </span>
                    {relatedGovtExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]"
                      >
                        <div>
                          <div className="font-semibold text-white">{exam.name}</div>
                          <div className="text-[10px] text-slate-400">{exam.organization}</div>
                        </div>
                        <a
                          href={exam.officialNotificationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#3B82F6] hover:underline"
                        >
                          <span>Official Portal</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-blue-500/20 bg-blue-500/5 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-blue-300">
                  <Briefcase className="w-4 h-4" />
                  <span>Private Industry &amp; Market Avenues</span>
                </div>
                <div className="space-y-1.5 text-slate-300">
                  {(track?.privateOpportunities || recommendation.privateOpportunities || [
                    "Corporate enterprises, consulting practices, and technology startups",
                  ]).map((priv, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      <span className="text-blue-400 font-bold">·</span>
                      <span>{priv}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Education Pathway & Potential Challenges */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h5 className="font-semibold text-white flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Education Pathway Steps</span>
              </h5>
              <div className="space-y-1.5">
                {(track?.educationPathway || recommendation.educationPathway || [
                  "Complete 10+2 secondary education",
                  "Pursue foundational undergraduate degree",
                  "Acquire hands-on projects & competitive exam preparation",
                ]).map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2 p-2 rounded bg-slate-900/70 border border-slate-800/60">
                    <span className="w-4 h-4 rounded-full bg-[#8B5CF6]/20 text-[#8B5CF6] text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h5 className="font-semibold text-white flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Potential Challenges &amp; Trade-offs</span>
              </h5>
              <div className="space-y-1.5">
                {(recommendation.watchOuts || [track?.honestTradeOff || "Requires sustained preparation"]).map(
                  (challenge, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 p-2 rounded bg-slate-900/70 border border-slate-800/60">
                      <span className="text-amber-400 font-bold shrink-0">!</span>
                      <span>{challenge}</span>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Suggested Next Actions */}
          <div className="space-y-2">
            <h5 className="font-semibold text-white flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>Suggested Next Actions for Your Stage</span>
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(track?.firstYearProjects || recommendation.suggestedNextSteps || [
                "Review syllabus and recommended reading materials",
                "Begin daily habit of reading current developments in this domain",
              ]).map((act, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-slate-200"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{act}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Alternative Careers */}
          {track?.alternativeCareers && track.alternativeCareers.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
              <span className="text-slate-400">Related Alternative Paths:</span>
              {track.alternativeCareers.map((altId) => {
                const alt = getCareerTrackById(altId);
                return (
                  <span
                    key={altId}
                    className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[11px]"
                  >
                    {alt?.title || altId}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
