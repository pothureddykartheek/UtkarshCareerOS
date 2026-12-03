import { ALL_CAREER_TRACKS, CAREER_CATALOG, CAREER_DOMAIN_LABELS } from "../src/data/careerCatalog.ts";
import type {
  AiExecutionMetadata,
  CareerAgentResponse,
  CareerComparisonResponse,
  CareerRoadmapResponse,
  LearningPlanResponse,
  RecommendResponsePayload,
  SkillGapResponsePayload,
} from "../src/domain/aiTypes.ts";
import type { StudentProfile } from "../src/domain/types.ts";
import {
  buildGenerationMetadata,
  formatAcademicYearLabel,
  resolveAuthoritativeTargetCareer,
} from "../src/domain/profileSync.ts";
import {
  executeStructuredGeminiWithFallback,
  type GeminiClientLike,
} from "./aiProvider.ts";
import {
  CAREER_AGENT_RESPONSE_SCHEMA,
  COMPARE_RESPONSE_SCHEMA,
  DiscoverValidationError,
  getPromptCatalogIndex,
  LEARNING_PLAN_RESPONSE_SCHEMA,
  parseAndValidateCareerAgentResponse,
  parseAndValidateComparisonResponse,
  parseAndValidateLearningPlanResponse,
  parseAndValidateRecommendationsResponse,
  parseAndValidateRoadmapResponse,
  parseAndValidateSkillGapResponse,
  RECOMMEND_RESPONSE_SCHEMA,
  ROADMAP_RESPONSE_SCHEMA,
  SKILL_GAP_RESPONSE_SCHEMA,
} from "./aiSchemas.ts";
import {
  buildRuleBasedCareerAgentResponse,
  buildRuleBasedComparison,
  buildRuleBasedLearningPlan,
  buildRuleBasedRecommendations,
  buildRuleBasedRoadmap,
  buildRuleBasedSkillGaps,
} from "./ruleBasedFallbacks.ts";

export {
  DiscoverUpstreamError,
  DiscoverValidationError,
  parseAndValidateCareerAgentResponse,
  parseAndValidateComparisonResponse,
  parseAndValidateLearningPlanResponse,
  parseAndValidateRecommendationsResponse,
  parseAndValidateRoadmapResponse,
  parseAndValidateSkillGapResponse,
  validateAgentRequest,
  validateCompareRequest,
  validateLearningPlanRequest,
  validateRecommendProfileInput,
  validateRoadmapRequest,
  validateSkillGapRequest,
} from "./aiSchemas.ts";

import type { OpenAiCompatibleClientLike } from "./aiProvider.ts";

export interface ProviderTestOverrides {
  client?: GeminiClientLike | null;
  openAiClient?: OpenAiCompatibleClientLike | null;
  apiKeyAvailable?: boolean;
  groqApiKeyAvailable?: boolean;
  openrouterApiKeyAvailable?: boolean;
  primaryModel?: string;
  secondaryModel?: string | null;
  groqModel?: string;
  openrouterModel?: string;
  maxAttemptsPerModel?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  timeoutMs?: number;
  totalBudgetMs?: number;
  signal?: AbortSignal;
  sleepFn?: (ms: number) => Promise<void>;
  randomFn?: () => number;
}

function summarizeStudentContext(profile: StudentProfile) {
  const activeTarget = resolveAuthoritativeTargetCareer(profile);
  return {
    careerStage: profile.careerStage,
    academicYear: profile.identity.academicYear,
    identity: profile.identity,
    activeTargetCareer: {
      careerId: activeTarget.careerId,
      title: activeTarget.track.title,
      isPinned: activeTarget.isPinned,
    },
    discoveryTraits: profile.discoveryTraits,
    skills: profile.currentSkills.map((s) => ({
      skillId: s.skillId,
      name: s.name,
      category: s.category,
      proficiency: s.proficiency,
    })),
    careerState: profile.careerState,
  };
}

function buildRecommendationPrompt(profile: StudentProfile): string {
  const catalogContext = ALL_CAREER_TRACKS.map((track) => ({
    id: track.id,
    title: track.title,
    domain: CAREER_DOMAIN_LABELS[track.domain] || track.domain,
    sector: track.sector,
    pathwayType: track.pathwayType || "both",
    beginnerFriendly: track.beginnerFriendly,
    codingIntensity: track.codingIntensity,
    mathDepth: track.mathDepth,
    designProductWeight: track.designProductWeight,
    learningCurve: track.learningCurve,
    internshipAccessibility: track.internshipAccessibility,
    tagline: track.tagline,
    honestTradeOff: track.honestTradeOff,
  }));

  const yearLabel = formatAcademicYearLabel(profile.identity.academicYear);

  return [
    "Analyze the following student or professional's self-reported profile and select 4 or 5 best-fit career tracks strictly from the provided CareerOS multi-sector catalog.",
    "",
    "STRICT GROUNDING & MULTI-SECTOR RULES:",
    "1. Choose `careerId` values ONLY from the `id` field in the catalog below. Never invent IDs.",
    "2. Base every reason strictly on the user's stated favorite subjects, disliked subjects, activities, strengths, priorities, academic year, weekly hours, and current skill ratings.",
    "3. DO NOT RECOMMEND IT/SOFTWARE CAREERS BY DEFAULT. If the user's primary interests are in healthcare/biology, civil services/governance, law, defence, core engineering, banking/finance, or creative design, match them to those respective sectors.",
    "4. Match scores (1–99) are directional exploratory alignment signals—NOT aptitude measurements or job guarantees.",
    `5. Tailor \`firstYearFocus\` (immediate next-stage focus) strictly to their current stage (${profile.careerStage}) and academic year (${yearLabel}) and weekly hours budget (${profile.identity.weeklyHoursAvailable} hrs/wk). Never output 1st-year advice if the student is ${yearLabel !== "1st-Year" ? yearLabel : "past 1st year"}.`,
    "",
    "USER PROFILE:",
    JSON.stringify(summarizeStudentContext(profile), null, 2),
    "",
    "MULTI-SECTOR CAREER CATALOG:",
    JSON.stringify(catalogContext, null, 2),
  ].join("\n");
}

function buildComparisonPrompt(profile: StudentProfile, careerIds: string[]): string {
  const tracks = ALL_CAREER_TRACKS.filter((t) => careerIds.includes(t.id));
  const catalogIndex = getPromptCatalogIndex();

  return [
    "Compare the following shortlisted career tracks for this college student.",
    "",
    "STRICT RULES:",
    "1. Set `bestStartingFitCareerId` to ONE exact ID from `careerIds`.",
    "2. Provide one `careerBreakdowns` entry for EACH career ID in `careerIds`.",
    "3. For `resourceIds`, select 0–4 IDs ONLY from the Curated Catalog Index below. NEVER output URLs or invent IDs.",
    "",
    "STUDENT PROFILE:",
    JSON.stringify(summarizeStudentContext(profile), null, 2),
    "",
    "CAREERS TO COMPARE:",
    JSON.stringify(tracks, null, 2),
    "",
    "CURATED CATALOG INDEX:",
    JSON.stringify(catalogIndex, null, 2),
  ].join("\n");
}

function buildSkillGapPrompt(
  profile: StudentProfile,
  track: (typeof CAREER_CATALOG)[number]
): string {
  const catalogIndex = getPromptCatalogIndex();
  return [
    `Perform a personalized skill-gap diagnostic for a student exploring "${track.title}" (careerId: "${track.id}").`,
    "",
    "STRICT RULES:",
    "1. Evaluate every core skill listed for this career track against the student's actual baseline (`none`, `beginner`, `intermediate`).",
    "2. Categorize each skill into exact `status` values: `foundation-met`, `priority-next`, or `long-term-stretch`.",
    "3. Select `recommendedResourceIds` ONLY from the `id` values in the Curated Catalog Index below. NEVER invent IDs or URLs.",
    "",
    "STUDENT CONTEXT:",
    JSON.stringify(summarizeStudentContext(profile), null, 2),
    "",
    "TARGET CAREER TRACK:",
    JSON.stringify(track, null, 2),
    "",
    "CURATED CATALOG INDEX:",
    JSON.stringify(catalogIndex, null, 2),
  ].join("\n");
}

function buildRoadmapPrompt(
  profile: StudentProfile,
  track: (typeof CAREER_CATALOG)[number]
): string {
  const catalogIndex = getPromptCatalogIndex();
  const yearLabel = formatAcademicYearLabel(profile.identity.academicYear);
  return [
    `Create a personalized 3-phase learning & project roadmap for "${track.title}" (careerId: "${track.id}") calibrated for a ${yearLabel} (${profile.careerStage}) learner.`,
    "",
    "STRICT RULES:",
    `1. Calibrate horizonLabel, pacing, project complexity, and internship goals strictly to the student's current academic year (${yearLabel}), stage (${profile.careerStage}), and weekly hours budget (${profile.identity.weeklyHoursAvailable} hrs/wk).`,
    "2. For `resourceIds` in each phase, pick ONLY `learning-resource` IDs from the Curated Catalog Index.",
    "3. For `opportunityIds`, pick ONLY `opportunity` IDs from the Curated Catalog Index. Never output URLs.",
    "",
    "STUDENT PROFILE:",
    JSON.stringify(summarizeStudentContext(profile), null, 2),
    "",
    "TARGET CAREER TRACK:",
    JSON.stringify(track, null, 2),
    "",
    "CURATED CATALOG INDEX:",
    JSON.stringify(catalogIndex, null, 2),
  ].join("\n");
}

function buildLearningPlanPrompt(
  profile: StudentProfile,
  track: (typeof CAREER_CATALOG)[number],
  focusSkillIds: string[]
): string {
  const catalogIndex = getPromptCatalogIndex().filter((e) => e.kind === "learning-resource");
  return [
    `Create a structured, weekly-hour-paced learning plan for "${track.title}" (careerId: "${track.id}").`,
    "",
    "STRICT RULES:",
    "1. Produce 2 to 5 focused modules tailored to the student's weekly hours budget and current skill ratings.",
    "2. For `resourceIds` in each module, select ONLY IDs from the Curated Learning Catalog Index below. Never output URLs.",
    focusSkillIds.length > 0
      ? `3. Prioritize these focus skills: ${focusSkillIds.join(", ")}.`
      : "3. Prioritize foundation and priority-next skills the student has not yet mastered.",
    "",
    "STUDENT PROFILE:",
    JSON.stringify(summarizeStudentContext(profile), null, 2),
    "",
    "TARGET CAREER TRACK:",
    JSON.stringify(track, null, 2),
    "",
    "CURATED LEARNING CATALOG INDEX:",
    JSON.stringify(catalogIndex, null, 2),
  ].join("\n");
}

function buildCareerAgentPrompt(
  profile: StudentProfile,
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }>
): string {
  const catalogIndex = getPromptCatalogIndex();
  const trackSummary = ALL_CAREER_TRACKS.map((t) => ({
    id: t.id,
    title: t.title,
    domain: CAREER_DOMAIN_LABELS[t.domain] || t.domain,
    sector: t.sector,
    beginnerFriendly: t.beginnerFriendly,
    coreSkills: t.coreSkills.map((s) => s.name),
    firstYearProjects: t.firstYearProjects,
  }));

  return [
    "Answer the user's career question using ONLY verified facts from their profile, the multi-sector CareerOS catalog, and the Curated Catalog Index.",
    "",
    "STRICT RULES:",
    "1. Never invent user experience, degrees, or external URLs.",
    "2. In `referencedCareerIds`, include ONLY exact `id` values from the Career Tracks list.",
    "3. In `resourceIds`, include ONLY `learning-resource` IDs from the Curated Catalog Index.",
    "4. In `opportunityIds`, include ONLY `opportunity` IDs from the Curated Catalog Index.",
    "",
    "STUDENT PROFILE:",
    JSON.stringify(summarizeStudentContext(profile), null, 2),
    "",
    "RECENT CONVERSATION:",
    JSON.stringify(history, null, 2),
    "",
    "CURRENT STUDENT QUESTION:",
    message,
    "",
    "CANONICAL CAREER TRACKS:",
    JSON.stringify(trackSummary, null, 2),
    "",
    "CURATED CATALOG INDEX:",
    JSON.stringify(catalogIndex, null, 2),
  ].join("\n");
}

function makeFallbackMeta(reason: string): AiExecutionMetadata {
  return {
    source: "rule-based-fallback",
    isAiGenerated: false,
    modelUsed: null,
    primaryModel: "",
    secondaryModel: null,
    fallbackUsed: true,
    fallbackReason: reason,
    attempts: [],
  };
}

export async function generateCareerRecommendations(
  profile: StudentProfile,
  overrides?: ProviderTestOverrides
): Promise<RecommendResponsePayload> {
  const generatedAt = new Date().toISOString();

  const execution = await executeStructuredGeminiWithFallback({
    featureName: "discover-recommend",
    prompt: buildRecommendationPrompt(profile),
    systemInstruction:
      "You are an honest, supportive college career advisor for university students. Return concise, grounded career recommendations strictly matching the JSON schema and canonical career IDs.",
    responseSchema: RECOMMEND_RESPONSE_SCHEMA,
    validateAndParse: (raw) => parseAndValidateRecommendationsResponse(raw, generatedAt),
    buildRuleBasedFallback: (reason) => buildRuleBasedRecommendations(profile, generatedAt, reason),
    ...overrides,
  });

  return {
    ...execution.data,
    model: execution.aiMeta.modelUsed,
    generatedAt,
    aiMeta: execution.aiMeta,
    generationContext: buildGenerationMetadata(profile),
  };
}

export async function generateCareerComparison(
  profile: StudentProfile,
  careerIds: string[],
  overrides?: ProviderTestOverrides
): Promise<CareerComparisonResponse> {
  const generatedAt = new Date().toISOString();

  const execution = await executeStructuredGeminiWithFallback({
    featureName: "discover-compare",
    prompt: buildComparisonPrompt(profile, careerIds),
    systemInstruction:
      "You are an objective technical career mentor comparing shortlisted career paths for a student. Return strict JSON and select resources ONLY by catalog ID.",
    responseSchema: COMPARE_RESPONSE_SCHEMA,
    validateAndParse: (raw) => parseAndValidateComparisonResponse(raw, careerIds, generatedAt),
    buildRuleBasedFallback: (reason) =>
      buildRuleBasedComparison(profile, careerIds, generatedAt, makeFallbackMeta(reason)),
    ...overrides,
  });

  return {
    ...execution.data,
    aiMeta: execution.aiMeta,
    generationContext: buildGenerationMetadata(profile),
  };
}

export async function generateSkillGapReport(
  profile: StudentProfile,
  careerId: string,
  overrides?: ProviderTestOverrides
): Promise<SkillGapResponsePayload> {
  const track = ALL_CAREER_TRACKS.find((c) => c.id === careerId);
  if (!track) {
    throw new DiscoverValidationError("Invalid careerId.", [`Unknown careerId '${careerId}'.`]);
  }

  const generatedAt = new Date().toISOString();
  const generationContext = buildGenerationMetadata(profile, careerId);

  const execution = await executeStructuredGeminiWithFallback({
    featureName: "discover-skill-gaps",
    prompt: buildSkillGapPrompt(profile, track),
    systemInstruction:
      "You are a practical university technical mentor. Diagnose skill gaps honestly, encourage beginners, select resources strictly by catalog ID, and return strict structured JSON.",
    responseSchema: SKILL_GAP_RESPONSE_SCHEMA,
    validateAndParse: (raw) => parseAndValidateSkillGapResponse(raw, careerId, generatedAt),
    buildRuleBasedFallback: () => buildRuleBasedSkillGaps(profile, careerId, generatedAt),
    ...overrides,
  });

  return {
    report: {
      ...execution.data,
      aiMeta: execution.aiMeta,
      generationContext,
    },
    model: execution.aiMeta.modelUsed,
    aiMeta: execution.aiMeta,
    generationContext,
  };
}

export async function generateCareerRoadmap(
  profile: StudentProfile,
  careerId: string,
  overrides?: ProviderTestOverrides
): Promise<CareerRoadmapResponse> {
  const track = CAREER_CATALOG.find((c) => c.id === careerId);
  if (!track) {
    throw new DiscoverValidationError("Invalid careerId.", [`Unknown careerId '${careerId}'.`]);
  }

  const generatedAt = new Date().toISOString();

  const execution = await executeStructuredGeminiWithFallback({
    featureName: "roadmap-generate",
    prompt: buildRoadmapPrompt(profile, track),
    systemInstruction:
      "You are a pragmatic college career strategist. Build realistic phased roadmaps calibrated to weekly hours and cite resources ONLY by catalog ID.",
    responseSchema: ROADMAP_RESPONSE_SCHEMA,
    validateAndParse: (raw) => parseAndValidateRoadmapResponse(raw, careerId, generatedAt),
    buildRuleBasedFallback: (reason) =>
      buildRuleBasedRoadmap(profile, careerId, generatedAt, makeFallbackMeta(reason)),
    ...overrides,
  });

  return {
    ...execution.data,
    aiMeta: execution.aiMeta,
    generationContext: buildGenerationMetadata(profile, careerId),
  };
}

export async function generateLearningPlan(
  profile: StudentProfile,
  careerId: string,
  focusSkillIds: string[] = [],
  overrides?: ProviderTestOverrides
): Promise<LearningPlanResponse> {
  const track = CAREER_CATALOG.find((c) => c.id === careerId);
  if (!track) {
    throw new DiscoverValidationError("Invalid careerId.", [`Unknown careerId '${careerId}'.`]);
  }

  const generatedAt = new Date().toISOString();
  const weeklyHours = profile.identity.weeklyHoursAvailable;

  const execution = await executeStructuredGeminiWithFallback({
    featureName: "learn-plan",
    prompt: buildLearningPlanPrompt(profile, track, focusSkillIds),
    systemInstruction:
      "You are a practical engineering instructor creating focused, beginner-friendly study modules. Select resources ONLY by curated catalog ID.",
    responseSchema: LEARNING_PLAN_RESPONSE_SCHEMA,
    validateAndParse: (raw) =>
      parseAndValidateLearningPlanResponse(raw, careerId, weeklyHours, generatedAt),
    buildRuleBasedFallback: (reason) =>
      buildRuleBasedLearningPlan(
        profile,
        careerId,
        focusSkillIds,
        generatedAt,
        makeFallbackMeta(reason)
      ),
    ...overrides,
  });

  return {
    ...execution.data,
    aiMeta: execution.aiMeta,
    generationContext: buildGenerationMetadata(profile, careerId),
  };
}

export async function generateCareerAgentReply(
  profile: StudentProfile,
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
  overrides?: ProviderTestOverrides
): Promise<CareerAgentResponse> {
  const generatedAt = new Date().toISOString();

  const execution = await executeStructuredGeminiWithFallback({
    featureName: "agent-respond",
    prompt: buildCareerAgentPrompt(profile, message, history),
    systemInstruction:
      "You are CareerOS AI Career Agent. Give concrete, honest advice grounded strictly in the student's profile, canonical career tracks, and curated catalog IDs. Never invent URLs.",
    responseSchema: CAREER_AGENT_RESPONSE_SCHEMA,
    validateAndParse: (raw) => parseAndValidateCareerAgentResponse(raw, generatedAt),
    buildRuleBasedFallback: (reason) =>
      buildRuleBasedCareerAgentResponse(profile, message, generatedAt, makeFallbackMeta(reason)),
    ...overrides,
  });

  return {
    ...execution.data,
    aiMeta: execution.aiMeta,
    generationContext: buildGenerationMetadata(profile),
  };
}
