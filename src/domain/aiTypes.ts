import type { CuratedCatalogEntry } from "../data/learningCatalog.ts";
import type { AcademicYear, CareerRecommendation, CareerStage, SkillGapReport } from "./types.ts";

export interface GenerationMetadata {
  generatedForProfileVersion?: number;
  generatedForTargetCareerId?: string | null;
  generatedForAcademicYear?: AcademicYear;
  generatedForStage?: CareerStage;
  stale?: boolean;
  staleReason?: string;
}

export type AiExecutionSource =
  | "gemini-primary"
  | "gemini-secondary"
  | "groq"
  | "openrouter"
  | "rule-based-fallback";

export interface AiExecutionAttempt {
  target: "primary" | "secondary" | "groq" | "openrouter" | "rule-based-fallback";
  model: string | null;
  succeeded: boolean;
  errorCode?: string;
  httpStatus?: number;
  durationMs?: number;
  retriedCount?: number;
}

export interface AiExecutionMetadata {
  source: AiExecutionSource;
  isAiGenerated: boolean;
  modelUsed: string | null;
  primaryModel: string;
  secondaryModel: string | null;
  groqModel?: string | null;
  openrouterModel?: string | null;
  fallbackUsed: boolean;
  fallbackReason?: string;
  durationMs?: number;
  attempts: AiExecutionAttempt[];
}

export interface AiProviderStatusSnapshot {
  geminiConfigured: boolean;
  geminiPrimaryModel: string;
  geminiSecondaryModel: string | null;
  groqConfigured: boolean;
  groqModel: string;
  openrouterConfigured: boolean;
  openrouterModel: string;
  configuredProvidersCount: number;
  lastExecution?: {
    featureName: string;
    source: AiExecutionSource;
    isAiGenerated: boolean;
    modelUsed: string | null;
    fallbackUsed: boolean;
    errorCode?: string;
    timestamp: string;
  } | null;
}

export interface RecommendResponsePayload {
  methodologyNote: string;
  recommendations: CareerRecommendation[];
  model: string | null;
  generatedAt: string;
  aiMeta: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
}

export interface CareerComparisonBreakdown {
  careerId: string;
  fitHeadline: string;
  keyAdvantage: string;
  keyChallenge: string;
  recommendedFirstExperiment: string;
}

export interface CareerComparisonResponse {
  careerIds: string[];
  bestStartingFitCareerId: string;
  comparisonSummary: string;
  tradeOffHighlights: string[];
  careerBreakdowns: CareerComparisonBreakdown[];
  decisionNextStep: string;
  resourceIds: string[];
  resolvedResources: CuratedCatalogEntry[];
  noVerifiedMatch: boolean;
  noMatchNotice?: string;
  generatedAt: string;
  aiMeta: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
}

export interface SkillGapResponsePayload {
  report: SkillGapReport;
  model: string | null;
  aiMeta: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
}

export interface RoadmapPhase {
  phaseNumber: number;
  title: string;
  durationLabel: string;
  focusSkills: string[];
  milestones: string[];
  deliverable: string;
  resourceIds: string[];
  resolvedResources: CuratedCatalogEntry[];
  noVerifiedMatch: boolean;
}

export interface CareerRoadmapResponse {
  careerId: string;
  horizonLabel: string;
  overview: string;
  phases: RoadmapPhase[];
  opportunityIds: string[];
  resolvedOpportunities: CuratedCatalogEntry[];
  noVerifiedMatch: boolean;
  noMatchNotice?: string;
  generatedAt: string;
  aiMeta: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
}

export interface LearningPlanModule {
  moduleNumber: number;
  title: string;
  targetSkill: string;
  estimatedHours: number;
  activities: string[];
  checkpoint: string;
  resourceIds: string[];
  resolvedResources: CuratedCatalogEntry[];
  noVerifiedMatch: boolean;
}

export interface LearningPlanResponse {
  careerId: string;
  weeklyHoursBudget: number;
  planSummary: string;
  modules: LearningPlanModule[];
  noVerifiedMatch: boolean;
  noMatchNotice?: string;
  generatedAt: string;
  aiMeta: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
}

export interface CareerAgentTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  structuredResponse?: CareerAgentResponse;
}

export interface CareerAgentResponse {
  replySummary: string;
  directAnswer: string;
  actionSteps: string[];
  referencedCareerIds: string[];
  resourceIds: string[];
  resolvedResources: CuratedCatalogEntry[];
  opportunityIds: string[];
  resolvedOpportunities: CuratedCatalogEntry[];
  noVerifiedMatch: boolean;
  noMatchNotice?: string;
  groundingNote: string;
  generatedAt: string;
  aiMeta: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
}
