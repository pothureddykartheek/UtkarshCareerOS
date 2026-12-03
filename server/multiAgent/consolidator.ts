import type { AiExecutionSource } from "../../src/domain/aiTypes.ts";
import type { StudentProfile } from "../../src/domain/types.ts";
import type {
  AgentId,
  AgentProvenanceSummary,
  AgentResponseEnvelope,
  AssessmentAiSummary,
  ProfileAnalystResult,
  CareerStrategistResult,
  RoadmapArchitectResult,
  SkillCoachResult,
  OpportunityScoutResult,
  IdentityCoachResult,
  ActionPlannerResult,
  ConsolidatedCareerReport,
} from "./types.ts";
import { computeCareerReadinessScore } from "../../src/domain/careerIntelligence.ts";
import {
  buildGenerationMetadata,
  formatAcademicYearLabel,
  resolveAuthoritativeTargetCareer,
} from "../../src/domain/profileSync.ts";

export function consolidateCareerReport(
  assessmentId: string,
  profile: StudentProfile,
  agentResults: {
    analyst: AgentResponseEnvelope<ProfileAnalystResult>;
    strategist: AgentResponseEnvelope<CareerStrategistResult>;
    roadmap: AgentResponseEnvelope<RoadmapArchitectResult>;
    skills: AgentResponseEnvelope<SkillCoachResult>;
    opportunities: AgentResponseEnvelope<OpportunityScoutResult>;
    identity: AgentResponseEnvelope<IdentityCoachResult>;
    planner: AgentResponseEnvelope<ActionPlannerResult>;
  }
): ConsolidatedCareerReport {
  const readiness = computeCareerReadinessScore(profile);
  const authTarget = resolveAuthoritativeTargetCareer(profile);
  const strategistTopTitle = agentResults.strategist.result?.rankedCareers[0]?.title ?? null;
  const primaryDirection = authTarget.isPinned
    ? authTarget.track.title
    : strategistTopTitle || authTarget.track.title;
  const yearLabel = formatAcademicYearLabel(profile.identity.academicYear);

  const orderedEntries: Array<[AgentId, AgentResponseEnvelope<any>]> = [
    ["profile-analyst", agentResults.analyst],
    ["career-strategist", agentResults.strategist],
    ["roadmap-architect", agentResults.roadmap],
    ["skill-coach", agentResults.skills],
    ["opportunity-scout", agentResults.opportunities],
    ["identity-coach", agentResults.identity],
    ["action-planner", agentResults.planner],
  ];

  const warnings: string[] = [];
  const providersUsedSet = new Set<AiExecutionSource>();
  const modelsUsedSet = new Set<string>();
  const fallbackAgents: AgentId[] = [];
  const failedAgents: AgentId[] = [];
  const agentProvenance = {} as Record<AgentId, AgentProvenanceSummary>;
  let aiGeneratedCount = 0;
  let fallbackCount = 0;
  let failedCount = 0;

  for (const [agentId, envelope] of orderedEntries) {
    if (envelope.status === "failed" || !envelope.result) {
      failedCount += 1;
      failedAgents.push(agentId);
      warnings.push(`Specialist agent '${agentId}' encountered an incomplete or failed execution state.`);
      agentProvenance[agentId] = {
        source: envelope.aiMeta?.source ?? "rule-based-fallback",
        isAiGenerated: false,
        modelUsed: envelope.aiMeta?.modelUsed ?? null,
        fallbackUsed: true,
        fallbackReason: envelope.error ?? "Agent execution failed.",
      };
      continue;
    }

    const meta = envelope.aiMeta;
    const isAi = Boolean(meta?.isAiGenerated);
    const source: AiExecutionSource = meta?.source ?? "rule-based-fallback";

    if (isAi) {
      aiGeneratedCount += 1;
      providersUsedSet.add(source);
      if (meta?.modelUsed) {
        modelsUsedSet.add(meta.modelUsed);
      }
      if (meta?.fallbackUsed) {
        warnings.push(
          `Agent '${agentId}' used fallback AI provider '${source}' (${meta.modelUsed ?? "unknown"}).`
        );
      }
    } else {
      fallbackCount += 1;
      fallbackAgents.push(agentId);
      warnings.push(
        `Agent '${agentId}' used deterministic rule-based fallback (Not AI-generated): ${
          meta?.fallbackReason ?? "AI providers unavailable."
        }`
      );
    }

    agentProvenance[agentId] = {
      source,
      isAiGenerated: isAi,
      modelUsed: meta?.modelUsed ?? null,
      fallbackUsed: meta?.fallbackUsed ?? !isAi,
      fallbackReason: meta?.fallbackReason,
    };
  }

  const completionStatus: AssessmentAiSummary["completionStatus"] =
    aiGeneratedCount === orderedEntries.length
      ? "full-ai"
      : aiGeneratedCount === 0
        ? "all-providers-failed"
        : "partial-ai";

  const aiSummary: AssessmentAiSummary = {
    completionStatus,
    totalAgents: orderedEntries.length,
    aiGeneratedCount,
    fallbackCount,
    failedCount,
    providersUsed: Array.from(providersUsedSet),
    modelsUsed: Array.from(modelsUsedSet),
    fallbackAgents,
    failedAgents,
    agentProvenance,
  };

  const executionModeNote =
    completionStatus === "full-ai"
      ? `All 7 specialist agents executed via live AI (${aiSummary.modelsUsed.join(", ") || "AI"}).`
      : completionStatus === "partial-ai"
        ? `${aiGeneratedCount}/7 agents executed via AI (${aiSummary.modelsUsed.join(", ")}); ${fallbackCount + failedCount} agent(s) used rule-based fallback or encountered errors.`
        : "All AI providers were unavailable; report sections are deterministic rule-based guidance (Not AI-generated).";

  const alternativeNote =
    authTarget.isPinned &&
    strategistTopTitle &&
    strategistTopTitle !== authTarget.track.title
      ? ` Top discovery match: ${strategistTopTitle}.`
      : "";

  return {
    assessmentId,
    profileId: profile.id,
    profileVersion: profile.profileVersion ?? 1,
    targetCareerId: authTarget.careerId,
    targetCareerTitle: authTarget.track.title,
    academicYear: profile.identity.academicYear,
    careerStage: profile.careerStage,
    generatedAt: new Date().toISOString(),
    generationContext: buildGenerationMetadata(profile, authTarget.careerId),
    agentStatuses: {
      "profile-analyst": agentResults.analyst.status,
      "career-strategist": agentResults.strategist.status,
      "roadmap-architect": agentResults.roadmap.status,
      "skill-coach": agentResults.skills.status,
      "opportunity-scout": agentResults.opportunities.status,
      "identity-coach": agentResults.identity.status,
      "action-planner": agentResults.planner.status,
    },
    aiSummary,
    warnings,
    sections: {
      1: {
        title: "Executive Career Summary",
        content: `Comprehensive multi-agent intelligence assessment for ${
          profile.identity.fullName || "Student"
        } (${profile.identity.degreeProgram}, ${yearLabel}). Active target career: ${primaryDirection}.${alternativeNote} Readiness score for ${readiness.targetCareerTitle} stands at ${readiness.overallScore}%. ${executionModeNote}`,
      },
      2: {
        title: "Student Profile Analysis",
        data: agentResults.analyst.result,
      },
      3: {
        title: "Strengths and Development Areas",
        strengths: agentResults.analyst.result?.strengths || [],
        developmentAreas: agentResults.analyst.result?.developmentAreas || [],
      },
      4: {
        title: "Ranked Career Recommendations",
        recommendations: agentResults.strategist.result?.rankedCareers || [],
      },
      5: {
        title: "Career-Fit Explanations",
        explanations:
          agentResults.strategist.result?.rankedCareers.map((c) => `${c.title}: ${c.fitExplanation}`) || [],
      },
      6: {
        title: "Readiness Assessment & Transparent Score",
        score: readiness.overallScore,
        rationale: readiness.summary,
      },
      7: {
        title: "Recommended Education and Career Pathways",
        pathways: ["Private Enterprise & Tech Tracks", "Government & Civil Service Examinations", "Core Engineering & Research"],
      },
      8: {
        title: "Short-, Medium- and Long-Term Roadmap",
        roadmap: agentResults.roadmap.result,
      },
      9: {
        title: "Skill-Gap Analysis",
        skillGaps: agentResults.skills.result,
      },
      10: {
        title: "Learning Recommendations",
        learningSequence: agentResults.skills.result?.learningSequence || [],
      },
      11: {
        title: "Project and Portfolio Recommendations",
        projects: agentResults.skills.result?.recommendedProjects || [],
      },
      12: {
        title: "Internship and Hackathon Opportunity Section",
        opportunities: agentResults.opportunities.result?.opportunities.filter((o) => o.category === "Hackathon" || o.category === "Internship") || [],
      },
      13: {
        title: "Scholarship and Competition Recommendations",
        scholarships: agentResults.opportunities.result?.opportunities.filter((o) => o.category !== "Hackathon" && o.category !== "Internship") || [],
      },
      14: {
        title: "Professional Identity Guidance",
        identity: agentResults.identity.result,
      },
      15: {
        title: "First-Week Action Plan",
        actionPlan: agentResults.planner.result,
      },
      16: {
        title: "Long-Term Milestones",
        milestones: agentResults.roadmap.result?.longTerm.milestones.map((m) => m.title) || [],
      },
      17: {
        title: "Important Assumptions and Limitations",
        limitations: [
          "Match scores represent probabilistic interest and skill alignment rather than guaranteed aptitude measurements.",
          "Opportunity deadlines and eligibility criteria are sourced from verified catalogs and require direct confirmation on official host portals.",
          executionModeNote,
        ],
      },
    },
  };
}
