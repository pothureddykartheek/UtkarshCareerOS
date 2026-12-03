import type { AiExecutionMetadata, AiExecutionSource, GenerationMetadata } from "../../src/domain/aiTypes.ts";
import type { AcademicYear, CareerStage } from "../../src/domain/types.ts";

export type AgentId =
  | "profile-analyst"
  | "career-strategist"
  | "roadmap-architect"
  | "skill-coach"
  | "opportunity-scout"
  | "identity-coach"
  | "action-planner";

export type AgentStatus = "pending" | "running" | "completed" | "failed" | "waiting";

export interface AgentResponseEnvelope<T> {
  assessmentId: string;
  agentId: AgentId;
  status: AgentStatus;
  result: T | null;
  evidence: string[];
  warnings: string[];
  missingInformation: string[];
  generatedAt: string;
  aiMeta?: AiExecutionMetadata;
  durationMs?: number;
  error?: string;
}

export interface AgentProvenanceSummary {
  source: AiExecutionSource;
  isAiGenerated: boolean;
  modelUsed: string | null;
  fallbackUsed: boolean;
  fallbackReason?: string;
}

export interface AssessmentAiSummary {
  completionStatus: "full-ai" | "partial-ai" | "all-providers-failed";
  totalAgents: number;
  aiGeneratedCount: number;
  fallbackCount: number;
  failedCount: number;
  providersUsed: AiExecutionSource[];
  modelsUsed: string[];
  fallbackAgents: AgentId[];
  failedAgents: AgentId[];
  agentProvenance: Record<AgentId, AgentProvenanceSummary>;
}

export interface ProfileAnalystResult {
  profileSummary: string;
  strengths: string[];
  developmentAreas: string[];
  interestClusters: string[];
  workingStylePreferences: string[];
  missingInformation: string[];
  confidenceScore: number;
}

export interface CareerStrategistResult {
  rankedCareers: Array<{
    careerId: string;
    title: string;
    sector: string;
    matchScore: number;
    fitExplanation: string;
    requiredQualifications: string[];
    challenges: string[];
    alternatives: string[];
  }>;
  methodologyNote: string;
}

export interface RoadmapArchitectResult {
  shortTerm: { timeframe: string; milestones: Array<{ title: string; criteria: string }> };
  mediumTerm: { timeframe: string; milestones: Array<{ title: string; criteria: string }> };
  longTerm: { timeframe: string; milestones: Array<{ title: string; criteria: string }> };
  dependencies: string[];
}

export interface SkillCoachResult {
  currentVsRequired: Array<{ skillName: string; currentLevel: string; targetLevel: string; gap: boolean }>;
  prioritySkills: string[];
  learningSequence: string[];
  recommendedProjects: string[];
}

export interface OpportunityScoutResult {
  opportunities: Array<{
    id: string;
    name: string;
    organizer: string | null;
    category: string;
    description: string;
    eligibility: string;
    sourceUrl: string | null;
    applicationUrl: string | null;
    officialDirectUrl: string | null;
    deadline: string;
    location: string;
    stipendOrAward: string | null;
    verificationStatus: "verified" | "unverified" | "sample";
    verificationEvidence: string;
    lastVerifiedDate: string | null;
    lastChecked: string;
  }>;
  liveRetrievalStatus: string;
}

export interface IdentityCoachResult {
  professionalIntroduction: string;
  resumeRecommendations: string[];
  linkedInHeadline: string;
  portfolioRecommendations: string[];
  interviewPriorities: string[];
}

export interface ActionPlannerResult {
  firstWeekPlan: Array<{ task: string; priority: "high" | "medium"; timeCommitment: string }>;
  monthlyPriorities: string[];
  weeklyTasks: Array<{ week: number; focus: string; tasks: string[] }>;
}

export interface ConsolidatedCareerReport {
  assessmentId: string;
  profileId: string;
  profileVersion?: number;
  targetCareerId?: string | null;
  targetCareerTitle?: string | null;
  academicYear?: AcademicYear;
  careerStage: CareerStage;
  generatedAt: string;
  generationContext?: GenerationMetadata;
  sections: {
    1: { title: "Executive Career Summary"; content: string };
    2: { title: "Student Profile Analysis"; data: ProfileAnalystResult | null };
    3: { title: "Strengths and Development Areas"; strengths: string[]; developmentAreas: string[] };
    4: { title: "Ranked Career Recommendations"; recommendations: any[] };
    5: { title: "Career-Fit Explanations"; explanations: string[] };
    6: { title: "Readiness Assessment & Transparent Score"; score: number; rationale: string };
    7: { title: "Recommended Education and Career Pathways"; pathways: string[] };
    8: { title: "Short-, Medium- and Long-Term Roadmap"; roadmap: RoadmapArchitectResult | null };
    9: { title: "Skill-Gap Analysis"; skillGaps: SkillCoachResult | null };
    10: { title: "Learning Recommendations"; learningSequence: string[] };
    11: { title: "Project and Portfolio Recommendations"; projects: string[] };
    12: { title: "Internship and Hackathon Opportunity Section"; opportunities: any[] };
    13: { title: "Scholarship and Competition Recommendations"; scholarships: any[] };
    14: { title: "Professional Identity Guidance"; identity: IdentityCoachResult | null };
    15: { title: "First-Week Action Plan"; actionPlan: ActionPlannerResult | null };
    16: { title: "Long-Term Milestones"; milestones: string[] };
    17: { title: "Important Assumptions and Limitations"; limitations: string[] };
  };
  agentStatuses: Record<AgentId, AgentStatus>;
  aiSummary?: AssessmentAiSummary;
  warnings: string[];
}

export interface MultiAgentExecutionRun {
  assessmentId: string;
  profileId: string;
  profileVersion?: number;
  targetCareerId?: string | null;
  targetCareerTitle?: string | null;
  academicYear?: AcademicYear;
  careerStage: CareerStage;
  status: "running" | "completed" | "failed";
  stages: Record<
    number,
    {
      stageNumber: number;
      status: AgentStatus;
      agents: Partial<Record<AgentId, AgentResponseEnvelope<any>>>;
    }
  >;
  consolidatedReport?: ConsolidatedCareerReport;
  aiSummary?: AssessmentAiSummary;
  generationContext?: GenerationMetadata;
  startedAt: string;
  completedAt?: string;
}
