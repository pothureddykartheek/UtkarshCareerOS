import type { CuratedCatalogEntry } from "../data/learningCatalog.ts";
import type {
  AiExecutionMetadata,
  AiExecutionSource,
  CareerAgentTurn,
  CareerComparisonResponse,
  CareerRoadmapResponse,
  GenerationMetadata,
  LearningPlanResponse,
} from "./aiTypes.ts";

export const CURRENT_PROFILE_SCHEMA_VERSION = 1;

export type AcademicYear =
  | "1st-year"
  | "2nd-year"
  | "3rd-year"
  | "4th-year"
  | "graduate";

export type CareerStage =
  | "class-10"
  | "class-12"
  | "undergraduate"
  | "post-graduate"
  | "working-professional";

export const CAREER_STAGE_LABELS: Record<CareerStage, string> = {
  "class-10": "After Class 10",
  "class-12": "Intermediate / Class 12",
  undergraduate: "Undergraduate",
  "post-graduate": "After Graduation",
  "working-professional": "Working Professionals",
};

export interface Class10StageData {
  educationStatus: string;
  board: string;
  favoriteSchoolSubjects: string[];
  preferredStream: "MPC" | "BiPC" | "MEC" | "CEC" | "HEC" | "Diploma" | "ITI" | "Undecided";
  careerInterests: string[];
  locationPreference: string;
  languagePreference: string;
}

export interface Class12StageData {
  stream: string;
  board: string;
  completionYear: number;
  entranceExamInterests: string[];
  preferredUgCourses: string[];
  targetColleges: string[];
  locationPreference: string;
  careerInterests: string[];
}

export interface UndergraduateStageData {
  degree: string;
  branch: string;
  specialization?: string;
  institution: string;
  currentYear: AcademicYear;
  graduationYear: number;
  technicalSkills: string[];
  nonTechnicalSkills: string[];
  careerGoals: string[];
  preferredLanguages: string[];
}

export interface PostGraduateStageData {
  completedDegree: string;
  specialization: string;
  graduationYear: number;
  existingSkills: string[];
  completedProjectsSummary: string;
  workExperienceMonths: number;
  primaryGoal: "entry-level-job" | "higher-studies-gate-cat" | "higher-studies-abroad" | "competitive-exams";
  targetRoles: string[];
}

export interface WorkingProfessionalStageData {
  currentRole: string;
  currentIndustry: string;
  yearsOfExperience: number;
  currentSkills: string[];
  targetRole: string;
  targetIndustry: string;
  transitionGoal: "switch-role" | "switch-industry" | "promotion" | "startup";
  upskillingInterests: string[];
}

export interface StageSpecificData {
  class10?: Class10StageData;
  class12?: Class12StageData;
  undergraduate?: UndergraduateStageData;
  postGraduate?: PostGraduateStageData;
  workingProfessional?: WorkingProfessionalStageData;
}

export interface StageHistoryEntry {
  stage: CareerStage;
  transitionedAt: string;
  stageDataSnapshot: StageSpecificData;
}

export type SkillProficiency = "none" | "beginner" | "intermediate";

export type SkillCategory =
  | "programming"
  | "core-cs"
  | "data-math"
  | "design-product"
  | "tools-collab";

export type WorkStylePreference =
  | "deep-technical"
  | "user-facing-product"
  | "research-analytical"
  | "hybrid-builder";

export type CollaborationStyle =
  | "independent-maker"
  | "small-team"
  | "cross-functional-lead";

export type CareerSector =
  | "it-technology"
  | "government-civil-services"
  | "banking-finance"
  | "management-business"
  | "engineering-core"
  | "healthcare-life-sciences"
  | "law-legal"
  | "education-research"
  | "defence-public-safety"
  | "entrepreneurship-startups"
  | "design-media-creative"
  | "social-sciences-policy";

export type CareerDomain =
  | "software-engineering"
  | "ai-data"
  | "cloud-security"
  | "systems-hardware"
  | "product-design"
  | CareerSector;

export type PathwayType = "government" | "private" | "both";

export interface StagePathwayGuide {
  stage: CareerStage;
  stageName: string;
  recommendedPathway: string;
  keyEntranceExamsOrCredentials: string[];
  immediateFocus: string;
}

export type LearningCurve = "gentle" | "moderate" | "steep";

export type InternshipAccessibility = "high" | "moderate" | "selective";

export type FutureModuleId =
  | "roadmap"
  | "learn"
  | "build"
  | "opportunities"
  | "identity"
  | "jobs"
  | "agent"
  | "government";

export interface StudentIdentity {
  fullName: string;
  degreeProgram: string;
  branch: string;
  academicYear: AcademicYear;
  weeklyHoursAvailable: number;
}

export interface InterestDimensionScores {
  people?: number;
  technology?: number;
  business?: number;
  research?: number;
  administration?: number;
  creativity?: number;
  problemSolving?: number;
}

export interface DiscoveryTraits {
  favoriteSubjects: string[];
  dislikedSubjects?: string[];
  naturalActivities: string[];
  hobbiesAndActivities?: string[];
  curiosityAreas?: string[];
  selfStrengths?: string[];
  workStylePreference: WorkStylePreference;
  workingEnvironments?: string[];
  interestDimensions?: InterestDimensionScores;
  careerPriorities?: string[];
  sectorAffinities?: CareerSector[];
  problemFocus: string[];
  collaborationStyle: CollaborationStyle;
  twelveMonthGoal: string;
  customInterestNotes?: string;
}

export interface StudentSkillEntry {
  skillId: string;
  name: string;
  category: SkillCategory;
  proficiency: SkillProficiency;
}

export interface CareerSkillRequirement {
  skillId: string;
  name: string;
  category: SkillCategory;
  priority: "foundation" | "core" | "stretch";
}

export interface CareerTrack {
  id: string;
  title: string;
  domain: CareerDomain;
  sector?: string;
  sectorId?: CareerSector;
  tagline: string;
  summary: string;
  pathwayType?: PathwayType;
  requiredQualifications?: string[];
  educationPathway?: string[];
  stageGuides?: Partial<Record<CareerStage, StagePathwayGuide>>;
  governmentOpportunities?: string[];
  privateOpportunities?: string[];
  potentialChallenges?: string[];
  alternativeCareers?: string[];
  officialExams?: string[];
  keySkills?: string[];
  beginnerFriendly: boolean;
  codingIntensity: 1 | 2 | 3 | 4 | 5;
  mathDepth: 1 | 2 | 3 | 4 | 5;
  designProductWeight: 1 | 2 | 3 | 4 | 5;
  learningCurve: LearningCurve;
  internshipAccessibility: InternshipAccessibility;
  dailyWorkBalance: {
    building: number;
    problemSolving: number;
    collaboration: number;
  };
  coreSkills: CareerSkillRequirement[];
  firstYearProjects: string[];
  entryRoles: string[];
  whyStudentsLikeIt: string;
  honestTradeOff: string;
}

export interface CareerRecommendation {
  careerId: string;
  matchScore: number;
  scoreLimitationNote?: string;
  fitSummary: string;
  whyItFits: string[];
  watchOuts: string[];
  firstYearFocus: string;
  generatedAt: string;
  // Enriched multi-sector recommendation details
  sector?: string;
  sectorId?: CareerSector;
  pathwayType?: PathwayType;
  whyMatchesInterests?: string;
  relevantFavoriteSubjects?: string[];
  requiredQualifications?: string[];
  importantSkills?: string[];
  educationPathway?: string[];
  governmentOpportunities?: string[];
  privateOpportunities?: string[];
  potentialChallenges?: string[];
  alternativeCareers?: string[];
  suggestedNextSteps?: string[];
}

export type SkillGapStatus =
  | "foundation-met"
  | "priority-next"
  | "long-term-stretch";

export interface SkillGapItem {
  skillId: string;
  skillName: string;
  category: SkillCategory;
  status: SkillGapStatus;
  currentLevel: SkillProficiency;
  targetLevel: string;
  rationale: string;
  firstStepIdea: string;
}

export interface SkillGapReport {
  careerId: string;
  readinessSummary: string;
  items: SkillGapItem[];
  explorationAreas: string[];
  recommendedResourceIds?: string[];
  resolvedResources?: CuratedCatalogEntry[];
  noVerifiedMatch?: boolean;
  noMatchNotice?: string;
  aiMeta?: AiExecutionMetadata;
  generationContext?: GenerationMetadata;
  generatedAt: string;
}

export interface CareerState {
  targetCareerId: string | null;
  shortlistedCareerIds: string[];
  exploredCareerIds: string[];
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  status: "planning" | "in-progress" | "completed";
  milestones: Array<{ id: string; title: string; done: boolean }>;
}

export type OpportunityVerificationStatus = "verified" | "unverified" | "sample";

export type OpportunityCategory =
  | "hackathon"
  | "internship"
  | "competition"
  | "scholarship"
  | "workshop";

export interface OpportunityRecord {
  id: string;
  title: string;
  organizer: string | null;
  category: OpportunityCategory;
  sector: string;
  description: string;
  verificationStatus: OpportunityVerificationStatus;
  officialDirectUrl: string | null;
  verificationEvidence: string;
  eligibility: string | null;
  deadline: string | null;
  location: string | null;
  stipendOrAward: string | null;
  lastVerifiedDate: string | null;
  relatedCareerIds: string[];
}

export interface JobApplicationItem {
  id: string;
  title: string;
  company: string;
  location: string;
  status: "applied" | "interview" | "selected" | "rejected";
  appliedDate: string;
  notes?: string;
}

export interface ProfessionalIdentityData {
  resumeSummary: string;
  coreSkills: string[];
  linkedInHeadline: string;
  interviewNotes: string;
}

export type ReportAgentId =
  | "profile-analyst"
  | "career-strategist"
  | "roadmap-architect"
  | "skill-coach"
  | "opportunity-scout"
  | "identity-coach"
  | "action-planner";

export type ReportProvenanceType =
  | "live-ai"
  | "mixed-ai-deterministic"
  | "deterministic"
  | "rule-based-fallback"
  | "degraded-failed";

export interface ReportSectionMeta {
  sectionNumber: number;
  title: string;
  purpose: string;
  contributingAgents: ReportAgentId[];
  includesDeterministicCalculation: boolean;
  upstreamInputs: string[];
  dependencies: string[];
  provenanceType: ReportProvenanceType;
  provenanceLabel: string;
  affectedByFailure: boolean;
  affectedByFallback: boolean;
  failedContributors: ReportAgentId[];
  fallbackContributors: ReportAgentId[];
  upstreamDegradedAgents: ReportAgentId[];
  statusNote?: string;
  sources: string[];
}

export interface ConsolidatedReportSections {
  1: {
    title: "Executive Career Summary";
    content: string;
    targetCareerId: string;
    targetCareerTitle: string;
    isPinned: boolean;
    academicYearLabel: string;
    readinessScore: number;
    keyHighlights: string[];
    immediateNextActions: Array<{ task: string; priority: "high" | "medium"; timeCommitment: string }>;
    targetConflictNote: string | null;
    meta: ReportSectionMeta;
  };
  2: {
    title: "Student Profile Analysis";
    data: {
      profileSummary: string;
      strengths: string[];
      developmentAreas: string[];
      interestClusters: string[];
      workingStylePreferences: string[];
      missingInformation: string[];
      confidenceScore: number;
    } | null;
    profileSnapshot: {
      fullName: string;
      careerStage: string;
      degreeProgram: string;
      branch: string;
      academicYearLabel: string;
      weeklyHoursAvailable: number;
      profileVersion: number;
      targetCareerTitle: string;
    };
    meta: ReportSectionMeta;
  };
  3: {
    title: "Strengths and Development Areas";
    strengths: string[];
    developmentAreas: string[];
    interestClusters: string[];
    workingStylePreferences: string[];
    ratedSkillsSummary: {
      intermediate: string[];
      beginner: string[];
      unratedCount: number;
    };
    missingInformation: string[];
    meta: ReportSectionMeta;
  };
  4: {
    title: "Ranked Career Recommendations";
    recommendations: any[];
    methodologyNote: string;
    activeTargetCareerId: string;
    meta: ReportSectionMeta;
  };
  5: {
    title: "Career-Fit Explanations";
    explanations: string[];
    detailedFits: Array<{
      careerId: string;
      title: string;
      sector: string;
      matchScore: number;
      isActiveTarget: boolean;
      fitExplanation: string;
      challenges: string[];
      requiredQualifications: string[];
      alternatives: string[];
      honestTradeOff?: string;
    }>;
    methodologyNote: string;
    targetVsTopRecommendationConflict: string | null;
    meta: ReportSectionMeta;
  };
  6: {
    title: "Readiness Assessment & Transparent Score";
    score: number;
    rationale: string;
    targetCareerTitle: string;
    categories: Array<{
      key: string;
      title: string;
      score: number;
      weight: number;
      weightedScore: number;
      maxScore: number;
      statusText: string;
      missingEvidence: string[];
    }>;
    missingEvidence: string[];
    meta: ReportSectionMeta;
  };
  7: {
    title: "Recommended Education and Career Pathways";
    pathways: string[];
    activeTrackPathway: {
      targetCareerTitle: string;
      pathwayType: string;
      educationPathway: string[];
      requiredQualifications: string[];
      stageGuidance: {
        stageName: string;
        recommendedPathway: string;
        keyEntranceExamsOrCredentials: string[];
        immediateFocus: string;
      } | null;
      privateOpportunities: string[];
      governmentOpportunities: string[];
      officialExams: string[];
      alternativeCareers: string[];
    };
    strategistAlternatives: string[];
    meta: ReportSectionMeta;
  };
  8: {
    title: "Short-, Medium- and Long-Term Roadmap";
    roadmap: {
      shortTerm: { timeframe: string; milestones: Array<{ title: string; criteria: string }> };
      mediumTerm: { timeframe: string; milestones: Array<{ title: string; criteria: string }> };
      longTerm: { timeframe: string; milestones: Array<{ title: string; criteria: string }> };
      dependencies: string[];
    } | null;
    targetCareerTitle: string;
    weeklyHoursAvailable: number;
    meta: ReportSectionMeta;
  };
  9: {
    title: "Skill-Gap Analysis";
    skillGaps: {
      currentVsRequired: Array<{
        skillName: string;
        currentLevel: string;
        targetLevel: string;
        gap: boolean;
      }>;
      prioritySkills: string[];
      learningSequence: string[];
      recommendedProjects: string[];
    } | null;
    targetCareerTitle: string;
    meta: ReportSectionMeta;
  };
  10: {
    title: "Learning Recommendations";
    learningSequence: string[];
    prioritySkills: string[];
    weeklyHoursBudget: number;
    curatedResources: Array<{
      id: string;
      title: string;
      provider: string;
      level: string;
      cost: string;
      url: string;
      description: string;
    }>;
    meta: ReportSectionMeta;
  };
  11: {
    title: "Project and Portfolio Recommendations";
    projects: string[];
    portfolioGuidance: string[];
    catalogStarterProjects: string[];
    academicYearLabel: string;
    meta: ReportSectionMeta;
  };
  12: {
    title: "Internship and Hackathon Opportunity Section";
    opportunities: any[];
    liveRetrievalStatus: string;
    emptyNotice: string | null;
    meta: ReportSectionMeta;
  };
  13: {
    title: "Scholarship and Competition Recommendations";
    scholarships: any[];
    liveRetrievalStatus: string;
    emptyNotice: string | null;
    meta: ReportSectionMeta;
  };
  14: {
    title: "Professional Identity Guidance";
    identity: {
      professionalIntroduction: string;
      resumeRecommendations: string[];
      linkedInHeadline: string;
      portfolioRecommendations: string[];
      interviewPriorities: string[];
    } | null;
    targetCareerTitle: string;
    meta: ReportSectionMeta;
  };
  15: {
    title: "First-Week Action Plan";
    actionPlan: {
      firstWeekPlan: Array<{ task: string; priority: "high" | "medium"; timeCommitment: string }>;
      monthlyPriorities: string[];
      weeklyTasks: Array<{ week: number; focus: string; tasks: string[] }>;
    } | null;
    weeklyHoursAvailable: number;
    targetCareerTitle: string;
    meta: ReportSectionMeta;
  };
  16: {
    title: "Long-Term Milestones";
    milestones: string[];
    timeframe: string;
    detailedMilestones: Array<{ title: string; criteria: string; completed: boolean }>;
    monthlyPriorities: string[];
    twelveMonthGoal: string;
    dependencies: string[];
    meta: ReportSectionMeta;
  };
  17: {
    title: "Important Assumptions and Limitations";
    limitations: string[];
    assumptions: string[];
    tradeOffs: string[];
    unresolvedConflicts: string[];
    dataSources: Array<{ category: string; detail: string; verificationNote: string }>;
    affectedSectionsByFailure: Array<{
      agentId: ReportAgentId;
      reason: string;
      affectedSectionNumbers: number[];
    }>;
    affectedSectionsByFallback: Array<{
      agentId: ReportAgentId;
      source: string;
      affectedSectionNumbers: number[];
    }>;
    meta: ReportSectionMeta;
  };
}

export interface MultiAgentAssessmentSnapshot {
  assessmentId: string;
  profileId: string;
  profileVersion?: number;
  targetCareerId?: string | null;
  targetCareerTitle?: string | null;
  academicYear?: AcademicYear;
  careerStage: string;
  status: "running" | "completed" | "failed";
  stages: Record<
    number,
    {
      stageNumber: number;
      status: string;
      agents: Record<
        string,
        {
          agentId: string;
          status: string;
          result: any;
          evidence: string[];
          warnings: string[];
          aiMeta?: AiExecutionMetadata;
          durationMs?: number;
          error?: string;
        }
      >;
    }
  >;
  aiSummary?: {
    completionStatus: "full-ai" | "partial-ai" | "all-providers-failed";
    totalAgents: number;
    aiGeneratedCount: number;
    fallbackCount: number;
    failedCount: number;
    providersUsed: AiExecutionSource[];
    modelsUsed: string[];
    fallbackAgents: string[];
    failedAgents: string[];
    agentProvenance?: Record<
      string,
      {
        source: AiExecutionSource;
        isAiGenerated: boolean;
        modelUsed: string | null;
        fallbackUsed: boolean;
        fallbackReason?: string;
      }
    >;
  };
  consolidatedReport?: {
    assessmentId: string;
    profileId?: string;
    targetCareerId?: string | null;
    targetCareerTitle?: string | null;
    profileVersion?: number;
    academicYear?: AcademicYear;
    careerStage?: CareerStage;
    generatedAt: string;
    generationContext?: GenerationMetadata;
    agentStatuses?: Record<string, string>;
    warnings: string[];
    aiSummary?: {
      completionStatus: "full-ai" | "partial-ai" | "all-providers-failed";
      totalAgents: number;
      aiGeneratedCount: number;
      fallbackCount: number;
      failedCount: number;
      providersUsed: AiExecutionSource[];
      modelsUsed: string[];
      fallbackAgents: string[];
      failedAgents: string[];
      agentProvenance?: Record<
        string,
        {
          source: AiExecutionSource;
          isAiGenerated: boolean;
          modelUsed: string | null;
          fallbackUsed: boolean;
          fallbackReason?: string;
        }
      >;
    };
    sections: ConsolidatedReportSections;
  };
  generationContext?: GenerationMetadata;
  startedAt: string;
  completedAt?: string;
}

export interface DiscoveryOutputs {
  recommendations: CareerRecommendation[];
  recommendationMethodology?: string;
  recommendationAiMeta?: AiExecutionMetadata;
  recommendationMeta?: GenerationMetadata;
  skillGapAnalyses: Record<string, SkillGapReport>;
  comparisonAnalysis?: CareerComparisonResponse;
  roadmaps?: Record<string, CareerRoadmapResponse>;
  learningPlans?: Record<string, LearningPlanResponse>;
  multiAgentAssessment?: MultiAgentAssessmentSnapshot;
  agentHistory?: CareerAgentTurn[];
  completedActionIds?: string[];
  completedMilestoneTitles?: string[];
  completedProjectTitles?: string[];
  bookmarkedOpportunityIds?: string[];
  projects?: ProjectItem[];
  jobApplications?: JobApplicationItem[];
  professionalIdentity?: ProfessionalIdentityData;
  profileDirtySinceLastRecommend: boolean;
}

export interface ModuleProgressState {
  discoverCompleted: boolean;
  onboardingStep: number;
  lastDiscoveryUpdate: string | null;
  futureModules: Record<FutureModuleId, { status: "coming-soon" }>;
}

export interface StudentProfile {
  id: string;
  schemaVersion: number;
  profileVersion: number;
  createdAt: string;
  updatedAt: string;
  careerStage: CareerStage;
  stageData: StageSpecificData;
  stageHistory?: StageHistoryEntry[];
  identity: StudentIdentity;
  discoveryTraits: DiscoveryTraits;
  currentSkills: StudentSkillEntry[];
  careerState: CareerState;
  discoveryOutputs: DiscoveryOutputs;
  moduleProgress: ModuleProgressState;
}

/**
 * Future integration contract for Module 8 (AI Career Agent) and external
 * connectors (MCP tools, n8n workflows, external opportunity APIs).
 */
export interface AgentContextSnapshot {
  profileId: string;
  identity: StudentIdentity;
  targetCareerId: string | null;
  shortlistedCareerIds: string[];
  skills: StudentSkillEntry[];
  discoverCompleted: boolean;
}

export interface IntegrationAdapterPort {
  readonly id: string;
  readonly label: string;
  readonly available: boolean;
}

export const STARTER_SKILLS_BASELINE: StudentSkillEntry[] = [
  { skillId: "c-cpp-basics", name: "C / C++ Basics", category: "programming", proficiency: "none" },
  { skillId: "python-basics", name: "Python Basics", category: "programming", proficiency: "none" },
  { skillId: "html-css-js", name: "HTML / CSS / JavaScript", category: "programming", proficiency: "none" },
  { skillId: "git-github", name: "Git & GitHub", category: "tools-collab", proficiency: "none" },
  { skillId: "dsa-logic", name: "Data Structures & Logic", category: "core-cs", proficiency: "none" },
  { skillId: "sql-databases", name: "SQL & Databases", category: "data-math", proficiency: "none" },
  { skillId: "math-stats", name: "Discrete Math & Probability", category: "data-math", proficiency: "none" },
  { skillId: "linux-cli", name: "Linux & Command Line", category: "core-cs", proficiency: "none" },
  { skillId: "figma-ui", name: "Figma & Interface Design", category: "design-product", proficiency: "none" },
  { skillId: "technical-writing", name: "Technical Writing & Docs", category: "tools-collab", proficiency: "none" },
];

export const CAREER_SECTOR_LABELS: Record<CareerSector, string> = {
  "it-technology": "IT and Technology",
  "government-civil-services": "Government and Civil Services",
  "banking-finance": "Banking and Finance",
  "management-business": "Management and Business",
  "engineering-core": "Engineering and Core Industries",
  "healthcare-life-sciences": "Healthcare and Life Sciences",
  "law-legal": "Law and Legal Services",
  "education-research": "Education and Research",
  "defence-public-safety": "Defence and Public Safety",
  "entrepreneurship-startups": "Entrepreneurship and Startups",
  "design-media-creative": "Design, Media and Creative Industries",
  "social-sciences-policy": "Social Sciences and Public Policy",
};

export const MULTI_SECTOR_SUBJECT_OPTIONS = [
  "Mathematics & Calculus",
  "Physics & Mechanics",
  "Chemistry & Chemical Sciences",
  "Biology & Life Sciences",
  "Computer Science & Programming",
  "Economics & Microeconomics",
  "Accountancy & Financial Management",
  "Business Studies & Management",
  "Indian Polity, Constitution & Civics",
  "History & World Affairs",
  "Geography & Environmental Science",
  "English Language & Literature",
  "Legal Studies & Jurisprudence",
  "Psychology & Human Behavior",
  "Visual Arts, Media & Design",
] as const;

export const WORKING_ENVIRONMENT_OPTIONS = [
  "Corporate / Modern Office",
  "Field / Outdoors & Public Sites",
  "Laboratory & Scientific Research Centre",
  "Courtroom & Legal Chambers",
  "Hospital, Clinic & Healthcare Setting",
  "Creative Studio / Media Production",
  "Classroom / Educational Campus",
  "Government Secretariat & Administrative Office",
  "Remote / Flexible Distributed Work",
] as const;

export const CAREER_PRIORITY_OPTIONS = [
  "High Job Stability & Security",
  "High Income & Wealth Creation",
  "Public Service & Societal Impact",
  "Creativity & Self-Expression",
  "Work-Life Balance & Predictability",
  "Intellectual Challenge & Discovery",
  "Leadership, Authority & Decision Making",
  "Entrepreneurial Autonomy & Risk-Taking",
] as const;

export const SELF_STRENGTH_OPTIONS = [
  "Logical reasoning & structured deduction",
  "Empathy, communication & working with people",
  "Quantitative calculation & financial analysis",
  "Writing, debating & persuasive argumentation",
  "Scientific curiosity & systematic experimentation",
  "Visual aesthetics, storytelling & artistic flair",
  "Organizational planning & administrative execution",
  "Hands-on building & technical troubleshooting",
] as const;

export const SUBJECT_OPTIONS = [
  "Programming Fundamentals",
  "Discrete Math & Logic",
  "Probability & Statistics",
  "Visual Design & Aesthetics",
  "Computer Architecture & OS",
  "Psychology & Human Behavior",
  "Economics & Business Strategy",
  "Physics & Simulation",
  "Biology & Life Sciences",
  "Indian Polity & Governance",
  "Commercial Accounting & Finance",
] as const;

export const ACTIVITY_OPTIONS = [
  "Building apps or websites people can click",
  "Solving algorithmic puzzles & logic problems",
  "Analyzing datasets to uncover patterns",
  "Sketching interfaces & improving user flows",
  "Public speaking, debating & policy discussions",
  "Financial budgeting, investment analysis & markets",
  "Scientific biology lab work & health observation",
  "Leading teams & community initiative coordination",
] as const;

export const PROBLEM_FOCUS_OPTIONS = [
  "Consumer Web & Mobile Products",
  "Artificial Intelligence & Automation",
  "Public Governance, Civil Services & Law",
  "Banking, Financial Markets & Investments",
  "Healthcare, Medicine & Biotech Innovation",
  "Core Infrastructure, Energy & Manufacturing",
  "Creative Media, Journalism & Design",
  "Higher Education & Scientific Research",
] as const;

export const TWELVE_MONTH_GOAL_OPTIONS = [
  "Identify a primary career direction and build 2 portfolio projects",
  "Prepare for targeted competitive / recruitment examinations",
  "Secure a high-impact internship or entry-level graduate placement",
  "Explore multiple sectors (Govt, Corporate, Core) before specializing",
  "Develop specialized professional skills and certification roadmap",
] as const;

export function createDefaultStudentProfile(
  overrides?: Partial<Pick<StudentProfile, "id">>
): StudentProfile {
  const now = new Date().toISOString();
  return {
    id: overrides?.id ?? `student_${Date.now().toString(36)}`,
    schemaVersion: CURRENT_PROFILE_SCHEMA_VERSION,
    profileVersion: 1,
    createdAt: now,
    updatedAt: now,
    careerStage: "undergraduate",
    stageData: {
      undergraduate: {
        degree: "BTech",
        branch: "Computer Science & Engineering (CSE)",
        institution: "",
        currentYear: "1st-year",
        graduationYear: new Date().getFullYear() + 4,
        technicalSkills: [],
        nonTechnicalSkills: [],
        careerGoals: [],
        preferredLanguages: [],
      },
    },
    stageHistory: [],
    identity: {
      fullName: "",
      degreeProgram: "BTech",
      branch: "Computer Science & Engineering (CSE)",
      academicYear: "1st-year",
      weeklyHoursAvailable: 10,
    },
    discoveryTraits: {
      favoriteSubjects: [],
      dislikedSubjects: [],
      naturalActivities: [],
      hobbiesAndActivities: [],
      curiosityAreas: [],
      selfStrengths: [],
      workStylePreference: "hybrid-builder",
      workingEnvironments: [],
      interestDimensions: {},
      careerPriorities: [],
      sectorAffinities: [],
      problemFocus: [],
      collaborationStyle: "small-team",
      twelveMonthGoal: TWELVE_MONTH_GOAL_OPTIONS[0],
    },
    currentSkills: STARTER_SKILLS_BASELINE.map((s) => ({ ...s })),
    careerState: {
      targetCareerId: null,
      shortlistedCareerIds: [],
      exploredCareerIds: [],
    },
    discoveryOutputs: {
      recommendations: [],
      skillGapAnalyses: {},
      profileDirtySinceLastRecommend: false,
    },
    moduleProgress: {
      discoverCompleted: false,
      onboardingStep: 1,
      lastDiscoveryUpdate: null,
      futureModules: {
        roadmap: { status: "coming-soon" },
        learn: { status: "coming-soon" },
        build: { status: "coming-soon" },
        opportunities: { status: "coming-soon" },
        identity: { status: "coming-soon" },
        jobs: { status: "coming-soon" },
        agent: { status: "coming-soon" },
        government: { status: "coming-soon" },
      },
    },
  };
}
