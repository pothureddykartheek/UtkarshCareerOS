import type { StudentProfile } from "../../src/domain/types.ts";
import type {
  AgentResponseEnvelope,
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
  const topCareer = agentResults.strategist.result?.rankedCareers[0]?.title || "Target Career Path";

  const warnings: string[] = [];
  for (const [key, envelope] of Object.entries(agentResults)) {
    if (envelope.status === "failed" || !envelope.result) {
      warnings.push(`Specialist agent '${key}' encountered an incomplete or failed execution state.`);
    }
  }

  return {
    assessmentId,
    profileId: profile.id,
    careerStage: profile.careerStage,
    generatedAt: new Date().toISOString(),
    agentStatuses: {
      "profile-analyst": agentResults.analyst.status,
      "career-strategist": agentResults.strategist.status,
      "roadmap-architect": agentResults.roadmap.status,
      "skill-coach": agentResults.skills.status,
      "opportunity-scout": agentResults.opportunities.status,
      "identity-coach": agentResults.identity.status,
      "action-planner": agentResults.planner.status,
    },
    warnings,
    sections: {
      1: {
        title: "Executive Career Summary",
        content: `Comprehensive multi-agent intelligence assessment for ${profile.identity.fullName || "Student"} (${profile.identity.degreeProgram}, ${profile.identity.academicYear}). Primary recommended direction: ${topCareer}. Readiness score stands at ${readiness.overallScore}%.`,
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
          "Opportunity deadlines and eligibility criteria are sourced from verified databases and require direct confirmation on official host portals.",
        ],
      },
    },
  };
}
