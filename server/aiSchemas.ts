import { Type } from "@google/genai";
import { ALL_CAREER_TRACKS, CAREER_CATALOG } from "../src/data/careerCatalog.ts";
import { CURATED_LEARNING_CATALOG } from "../src/data/learningCatalog.ts";
import { resolveCatalogResourcesByIds } from "../src/domain/catalogValidation.ts";
import type {
  CareerComparisonBreakdown,
  CareerComparisonResponse,
  CareerRoadmapResponse,
  LearningPlanModule,
  LearningPlanResponse,
  RoadmapPhase,
  CareerAgentResponse,
  AiExecutionMetadata,
} from "../src/domain/aiTypes.ts";
import {
  createDefaultStudentProfile,
  type CareerRecommendation,
  type SkillCategory,
  type SkillGapItem,
  type SkillGapReport,
  type SkillGapStatus,
  type SkillProficiency,
  type StudentProfile,
} from "../src/domain/types.ts";

export class DiscoverValidationError extends Error {
  readonly details: string[];
  constructor(message: string, details: string[]) {
    super(message);
    this.name = "DiscoverValidationError";
    this.details = details;
  }
}

export class DiscoverUpstreamError extends Error {
  readonly statusCode: number;
  readonly code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "DiscoverUpstreamError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const VALID_CAREER_IDS = new Set(ALL_CAREER_TRACKS.map((c) => c.id));
const VALID_SKILL_CATEGORIES = new Set<SkillCategory>([
  "programming",
  "core-cs",
  "data-math",
  "design-product",
  "tools-collab",
]);
const VALID_GAP_STATUSES = new Set<SkillGapStatus>([
  "foundation-met",
  "priority-next",
  "long-term-stretch",
]);
const VALID_CURRENT_LEVELS = new Set<SkillProficiency>(["none", "beginner", "intermediate"]);

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asNonEmptyStrings(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, maxItems);
}

export function parseJsonObject(rawText: string, featureLabel: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      `AI provider returned malformed JSON for ${featureLabel}.`
    );
  }
  if (!isPlainObject(parsed)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      `AI provider response structure for ${featureLabel} was not a JSON object.`
    );
  }
  return parsed;
}

// ---------- Request Validators ----------

export function validateRecommendProfileInput(body: unknown): StudentProfile {
  const details: string[] = [];

  if (!isPlainObject(body)) {
    throw new DiscoverValidationError("Request body must be a JSON object.", [
      "Expected `{ profile: StudentProfile }` or a `StudentProfile` object.",
    ]);
  }

  const candidate = isPlainObject(body.profile) ? body.profile : body;
  const identity = isPlainObject(candidate.identity) ? candidate.identity : null;
  if (!identity) {
    details.push("Missing student `identity` object.");
  } else {
    if (typeof identity.fullName !== "string" || identity.fullName.trim().length < 2) {
      details.push("`identity.fullName` must be at least 2 characters.");
    }
    if (typeof identity.degreeProgram !== "string" || !identity.degreeProgram.trim()) {
      details.push("`identity.degreeProgram` is required.");
    }
    if (typeof identity.branch !== "string" || !identity.branch.trim()) {
      details.push("`identity.branch` is required.");
    }
    const hrs = Number(identity.weeklyHoursAvailable);
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 60) {
      details.push("`identity.weeklyHoursAvailable` must be a number between 1 and 60.");
    }
  }

  const traits = isPlainObject(candidate.discoveryTraits) ? candidate.discoveryTraits : null;
  if (!traits) {
    details.push("Missing `discoveryTraits` object.");
  } else {
    if (!Array.isArray(traits.favoriteSubjects) || traits.favoriteSubjects.length === 0) {
      details.push("Select at least 1 item in `discoveryTraits.favoriteSubjects`.");
    }
    if (!Array.isArray(traits.naturalActivities) || traits.naturalActivities.length === 0) {
      details.push("Select at least 1 item in `discoveryTraits.naturalActivities`.");
    }
    if (!Array.isArray(traits.problemFocus) || traits.problemFocus.length === 0) {
      details.push("Select at least 1 item in `discoveryTraits.problemFocus`.");
    }
    if (typeof traits.twelveMonthGoal !== "string" || traits.twelveMonthGoal.trim().length < 5) {
      details.push("`discoveryTraits.twelveMonthGoal` is required.");
    }
  }

  if (!Array.isArray(candidate.currentSkills)) {
    details.push("`currentSkills` must be an array of skill entries.");
  }

  if (details.length > 0) {
    throw new DiscoverValidationError("Invalid student profile for career matching.", details);
  }

  const base = createDefaultStudentProfile({
    id: typeof candidate.id === "string" && candidate.id.trim() ? candidate.id : undefined,
  });

  const rawProfileVersion = Number(candidate.profileVersion);
  const profileVersion =
    Number.isFinite(rawProfileVersion) && rawProfileVersion >= 1
      ? Math.floor(rawProfileVersion)
      : base.profileVersion;

  return {
    ...base,
    ...(candidate as Partial<StudentProfile>),
    profileVersion,
    identity: {
      ...base.identity,
      ...(isPlainObject(candidate.identity) ? (candidate.identity as Partial<StudentProfile["identity"]>) : {}),
    },
    discoveryTraits: {
      ...base.discoveryTraits,
      ...(isPlainObject(candidate.discoveryTraits)
        ? (candidate.discoveryTraits as Partial<StudentProfile["discoveryTraits"]>)
        : {}),
    },
    careerState: {
      ...base.careerState,
      ...(isPlainObject(candidate.careerState)
        ? (candidate.careerState as Partial<StudentProfile["careerState"]>)
        : {}),
    },
    discoveryOutputs: {
      ...base.discoveryOutputs,
      ...(isPlainObject(candidate.discoveryOutputs)
        ? (candidate.discoveryOutputs as Partial<StudentProfile["discoveryOutputs"]>)
        : {}),
    },
    stageData: {
      ...base.stageData,
      ...(isPlainObject(candidate.stageData)
        ? (candidate.stageData as Partial<StudentProfile["stageData"]>)
        : {}),
    },
    moduleProgress: {
      ...base.moduleProgress,
      ...(isPlainObject(candidate.moduleProgress)
        ? (candidate.moduleProgress as Partial<StudentProfile["moduleProgress"]>)
        : {}),
    },
  };
}

export function validateSkillGapRequest(body: unknown): {
  profile: StudentProfile;
  careerId: string;
} {
  if (!isPlainObject(body)) {
    throw new DiscoverValidationError("Request body must be a JSON object.", [
      "Expected `{ profile: StudentProfile, careerId: string }`.",
    ]);
  }

  const careerId = typeof body.careerId === "string" ? body.careerId.trim() : "";
  const details: string[] = [];

  if (!careerId || !VALID_CAREER_IDS.has(careerId)) {
    details.push("`careerId` must be a valid canonical career ID from the CareerOS catalog.");
  }

  let profile: StudentProfile | null = null;
  try {
    profile = validateRecommendProfileInput(body);
  } catch (err) {
    if (err instanceof DiscoverValidationError) {
      details.push(...err.details);
    } else {
      details.push("Invalid student profile.");
    }
  }

  if (details.length > 0 || !profile) {
    throw new DiscoverValidationError("Invalid skill-gap diagnostic request.", details);
  }

  return { profile, careerId };
}

export function validateCompareRequest(body: unknown): {
  profile: StudentProfile;
  careerIds: string[];
} {
  if (!isPlainObject(body)) {
    throw new DiscoverValidationError("Request body must be a JSON object.", [
      "Expected `{ profile: StudentProfile, careerIds: string[] }`.",
    ]);
  }

  const details: string[] = [];
  const rawIds = Array.isArray(body.careerIds) ? body.careerIds : [];
  const careerIds = Array.from(
    new Set(
      rawIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter((id) => VALID_CAREER_IDS.has(id))
    )
  );

  if (careerIds.length < 2 || careerIds.length > 3) {
    details.push("`careerIds` must contain 2 or 3 unique canonical career IDs.");
  }

  let profile: StudentProfile | null = null;
  try {
    profile = validateRecommendProfileInput(body);
  } catch (err) {
    if (err instanceof DiscoverValidationError) {
      details.push(...err.details);
    } else {
      details.push("Invalid student profile.");
    }
  }

  if (details.length > 0 || !profile) {
    throw new DiscoverValidationError("Invalid career comparison request.", details);
  }

  return { profile, careerIds };
}

export function validateRoadmapRequest(body: unknown): {
  profile: StudentProfile;
  careerId: string;
} {
  if (!isPlainObject(body)) {
    throw new DiscoverValidationError("Request body must be a JSON object.", [
      "Expected `{ profile: StudentProfile, careerId: string }`.",
    ]);
  }

  const careerId = typeof body.careerId === "string" ? body.careerId.trim() : "";
  const details: string[] = [];

  if (!careerId || !VALID_CAREER_IDS.has(careerId)) {
    details.push("`careerId` must be a valid canonical career ID.");
  }

  let profile: StudentProfile | null = null;
  try {
    profile = validateRecommendProfileInput(body);
  } catch (err) {
    if (err instanceof DiscoverValidationError) {
      details.push(...err.details);
    } else {
      details.push("Invalid student profile.");
    }
  }

  if (details.length > 0 || !profile) {
    throw new DiscoverValidationError("Invalid roadmap request.", details);
  }

  return { profile, careerId };
}

export function validateLearningPlanRequest(body: unknown): {
  profile: StudentProfile;
  careerId: string;
  focusSkillIds: string[];
} {
  const { profile, careerId } = validateRoadmapRequest(body);
  const rawFocus = isPlainObject(body) && Array.isArray(body.focusSkillIds) ? body.focusSkillIds : [];
  const focusSkillIds = Array.from(
    new Set(
      rawFocus
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim())
    )
  ).slice(0, 6);

  return { profile, careerId, focusSkillIds };
}

export function validateAgentRequest(body: unknown): {
  profile: StudentProfile;
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
} {
  if (!isPlainObject(body)) {
    throw new DiscoverValidationError("Request body must be a JSON object.", [
      "Expected `{ profile: StudentProfile, message: string }`.",
    ]);
  }

  const details: string[] = [];
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 3 || message.length > 1000) {
    details.push("`message` must be between 3 and 1000 characters.");
  }

  let profile: StudentProfile | null = null;
  try {
    profile = validateRecommendProfileInput(body);
  } catch (err) {
    if (err instanceof DiscoverValidationError) {
      details.push(...err.details);
    } else {
      details.push("Invalid student profile.");
    }
  }

  if (details.length > 0 || !profile) {
    throw new DiscoverValidationError("Invalid AI Career Agent request.", details);
  }

  const history = Array.isArray(body.history)
    ? body.history
        .filter(
          (item): item is { role: "user" | "assistant"; content: string } =>
            isPlainObject(item) &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.content === "string" &&
            item.content.trim().length > 0
        )
        .slice(-6)
    : [];

  return { profile, message, history };
}

// ---------- Gemini Structured Response Schemas ----------

export const RECOMMEND_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    methodologyNote: {
      type: Type.STRING,
      description:
        "A 1-2 sentence transparent explanation of how these exploratory match scores are estimated from self-reported traits and their limitations.",
    },
    recommendations: {
      type: Type.ARRAY,
      description:
        "4 to 5 ranked career recommendations using exact canonical career IDs from the catalog.",
      items: {
        type: Type.OBJECT,
        properties: {
          careerId: { type: Type.STRING },
          matchScore: { type: Type.INTEGER },
          scoreLimitationNote: { type: Type.STRING },
          fitSummary: { type: Type.STRING },
          whyItFits: { type: Type.ARRAY, items: { type: Type.STRING } },
          watchOuts: { type: Type.ARRAY, items: { type: Type.STRING } },
          firstYearFocus: { type: Type.STRING },
        },
        required: [
          "careerId",
          "matchScore",
          "scoreLimitationNote",
          "fitSummary",
          "whyItFits",
          "watchOuts",
          "firstYearFocus",
        ],
      },
    },
  },
  required: ["methodologyNote", "recommendations"],
};

export const COMPARE_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    bestStartingFitCareerId: { type: Type.STRING },
    comparisonSummary: { type: Type.STRING },
    tradeOffHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
    careerBreakdowns: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          careerId: { type: Type.STRING },
          fitHeadline: { type: Type.STRING },
          keyAdvantage: { type: Type.STRING },
          keyChallenge: { type: Type.STRING },
          recommendedFirstExperiment: { type: Type.STRING },
        },
        required: [
          "careerId",
          "fitHeadline",
          "keyAdvantage",
          "keyChallenge",
          "recommendedFirstExperiment",
        ],
      },
    },
    decisionNextStep: { type: Type.STRING },
    resourceIds: {
      type: Type.ARRAY,
      description: "Catalog IDs ONLY from the curated learning catalog. Never output URLs.",
      items: { type: Type.STRING },
    },
  },
  required: [
    "bestStartingFitCareerId",
    "comparisonSummary",
    "tradeOffHighlights",
    "careerBreakdowns",
    "decisionNextStep",
    "resourceIds",
  ],
};

export const SKILL_GAP_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    readinessSummary: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skillId: { type: Type.STRING },
          skillName: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description: "One of: programming, core-cs, data-math, design-product, tools-collab",
          },
          status: {
            type: Type.STRING,
            description: "One of: foundation-met, priority-next, long-term-stretch",
          },
          currentLevel: {
            type: Type.STRING,
            description: "One of: none, beginner, intermediate",
          },
          targetLevel: { type: Type.STRING },
          rationale: { type: Type.STRING },
          firstStepIdea: { type: Type.STRING },
        },
        required: [
          "skillId",
          "skillName",
          "category",
          "status",
          "currentLevel",
          "targetLevel",
          "rationale",
          "firstStepIdea",
        ],
      },
    },
    explorationAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedResourceIds: {
      type: Type.ARRAY,
      description: "Curated catalog IDs only. Never invent IDs or URLs.",
      items: { type: Type.STRING },
    },
  },
  required: ["readinessSummary", "items", "explorationAreas", "recommendedResourceIds"],
};

export const ROADMAP_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    horizonLabel: { type: Type.STRING },
    overview: { type: Type.STRING },
    phases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phaseNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          durationLabel: { type: Type.STRING },
          focusSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          milestones: { type: Type.ARRAY, items: { type: Type.STRING } },
          deliverable: { type: Type.STRING },
          resourceIds: {
            type: Type.ARRAY,
            description: "Curated catalog IDs only.",
            items: { type: Type.STRING },
          },
        },
        required: [
          "phaseNumber",
          "title",
          "durationLabel",
          "focusSkills",
          "milestones",
          "deliverable",
          "resourceIds",
        ],
      },
    },
    opportunityIds: {
      type: Type.ARRAY,
      description: "Curated catalog opportunity IDs only.",
      items: { type: Type.STRING },
    },
  },
  required: ["horizonLabel", "overview", "phases", "opportunityIds"],
};

export const LEARNING_PLAN_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    planSummary: { type: Type.STRING },
    modules: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          moduleNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          targetSkill: { type: Type.STRING },
          estimatedHours: { type: Type.INTEGER },
          activities: { type: Type.ARRAY, items: { type: Type.STRING } },
          checkpoint: { type: Type.STRING },
          resourceIds: {
            type: Type.ARRAY,
            description: "Curated catalog learning-resource IDs only.",
            items: { type: Type.STRING },
          },
        },
        required: [
          "moduleNumber",
          "title",
          "targetSkill",
          "estimatedHours",
          "activities",
          "checkpoint",
          "resourceIds",
        ],
      },
    },
  },
  required: ["planSummary", "modules"],
};

export const CAREER_AGENT_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    replySummary: { type: Type.STRING },
    directAnswer: { type: Type.STRING },
    actionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    referencedCareerIds: { type: Type.ARRAY, items: { type: Type.STRING } },
    resourceIds: {
      type: Type.ARRAY,
      description: "Curated catalog learning-resource IDs only.",
      items: { type: Type.STRING },
    },
    opportunityIds: {
      type: Type.ARRAY,
      description: "Curated catalog opportunity IDs only.",
      items: { type: Type.STRING },
    },
    groundingNote: { type: Type.STRING },
  },
  required: [
    "replySummary",
    "directAnswer",
    "actionSteps",
    "referencedCareerIds",
    "resourceIds",
    "opportunityIds",
    "groundingNote",
  ],
};

// ---------- Strict Backend Response Validators ----------

export function parseAndValidateRecommendationsResponse(
  rawText: string,
  generatedAt: string,
  validCareerIds: Set<string> = VALID_CAREER_IDS
): { methodologyNote: string; recommendations: CareerRecommendation[] } {
  const parsed = parseJsonObject(rawText, "career recommendations");

  const methodologyNote =
    typeof parsed.methodologyNote === "string" && parsed.methodologyNote.trim().length >= 15
      ? parsed.methodologyNote.trim()
      : "";

  if (!methodologyNote) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini response omitted the required score methodology explanation."
    );
  }

  if (!Array.isArray(parsed.recommendations)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini response omitted the recommendations list."
    );
  }

  const seenIds = new Set<string>();
  const validated: CareerRecommendation[] = [];

  for (const item of parsed.recommendations) {
    if (!isPlainObject(item)) continue;
    const careerId = typeof item.careerId === "string" ? item.careerId.trim() : "";
    if (!validCareerIds.has(careerId) || seenIds.has(careerId)) continue;

    const rawScore = Number(item.matchScore);
    if (!Number.isFinite(rawScore)) continue;
    const matchScore = Math.max(1, Math.min(99, Math.round(rawScore)));

    const scoreLimitationNote =
      typeof item.scoreLimitationNote === "string" ? item.scoreLimitationNote.trim() : "";
    const fitSummary = typeof item.fitSummary === "string" ? item.fitSummary.trim() : "";
    const firstYearFocus =
      typeof item.firstYearFocus === "string" ? item.firstYearFocus.trim() : "";
    const whyItFits = asNonEmptyStrings(item.whyItFits, 4);
    const watchOuts = asNonEmptyStrings(item.watchOuts, 3);

    if (
      !scoreLimitationNote ||
      !fitSummary ||
      !firstYearFocus ||
      whyItFits.length === 0 ||
      watchOuts.length === 0
    ) {
      continue;
    }

    seenIds.add(careerId);
    validated.push({
      careerId,
      matchScore,
      scoreLimitationNote,
      fitSummary,
      whyItFits,
      watchOuts,
      firstYearFocus,
      generatedAt,
    });
  }

  if (validated.length < 4 || validated.length > 5) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini returned an invalid number of canonical career recommendations."
    );
  }

  validated.sort((a, b) => b.matchScore - a.matchScore);
  return { methodologyNote, recommendations: validated };
}

export function parseAndValidateComparisonResponse(
  rawText: string,
  requestedCareerIds: string[],
  generatedAt: string,
  placeholderMeta?: AiExecutionMetadata
): CareerComparisonResponse {
  const parsed = parseJsonObject(rawText, "career comparison");
  const allowedSet = new Set(requestedCareerIds);

  const bestStartingFitCareerId =
    typeof parsed.bestStartingFitCareerId === "string" &&
    allowedSet.has(parsed.bestStartingFitCareerId.trim())
      ? parsed.bestStartingFitCareerId.trim()
      : "";

  const comparisonSummary =
    typeof parsed.comparisonSummary === "string" ? parsed.comparisonSummary.trim() : "";
  const decisionNextStep =
    typeof parsed.decisionNextStep === "string" ? parsed.decisionNextStep.trim() : "";
  const tradeOffHighlights = asNonEmptyStrings(parsed.tradeOffHighlights, 5);

  if (
    !bestStartingFitCareerId ||
    !comparisonSummary ||
    !decisionNextStep ||
    tradeOffHighlights.length === 0 ||
    !Array.isArray(parsed.careerBreakdowns)
  ) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini career comparison response missed required comparison fields."
    );
  }

  const seenCareers = new Set<string>();
  const breakdowns: CareerComparisonBreakdown[] = [];
  for (const item of parsed.careerBreakdowns) {
    if (!isPlainObject(item)) continue;
    const careerId = typeof item.careerId === "string" ? item.careerId.trim() : "";
    if (!allowedSet.has(careerId) || seenCareers.has(careerId)) continue;

    const fitHeadline = typeof item.fitHeadline === "string" ? item.fitHeadline.trim() : "";
    const keyAdvantage = typeof item.keyAdvantage === "string" ? item.keyAdvantage.trim() : "";
    const keyChallenge = typeof item.keyChallenge === "string" ? item.keyChallenge.trim() : "";
    const recommendedFirstExperiment =
      typeof item.recommendedFirstExperiment === "string"
        ? item.recommendedFirstExperiment.trim()
        : "";

    if (!fitHeadline || !keyAdvantage || !keyChallenge || !recommendedFirstExperiment) {
      continue;
    }

    seenCareers.add(careerId);
    breakdowns.push({
      careerId,
      fitHeadline,
      keyAdvantage,
      keyChallenge,
      recommendedFirstExperiment,
    });
  }

  if (breakdowns.length !== requestedCareerIds.length) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini comparison response did not cover all requested career tracks."
    );
  }

  const resolved = resolveCatalogResourcesByIds(parsed.resourceIds, {
    maxItems: 5,
    noMatchNotice:
      "No curated catalog resource matched this comparison selection yet.",
  });

  return {
    careerIds: requestedCareerIds,
    bestStartingFitCareerId,
    comparisonSummary,
    tradeOffHighlights,
    careerBreakdowns: breakdowns,
    decisionNextStep,
    resourceIds: resolved.entries.map((e) => e.id),
    resolvedResources: resolved.entries,
    noVerifiedMatch: resolved.noVerifiedMatch,
    noMatchNotice: resolved.notice,
    generatedAt,
    aiMeta: placeholderMeta ?? {
      source: "gemini-primary",
      isAiGenerated: true,
      modelUsed: null,
      primaryModel: "",
      secondaryModel: null,
      fallbackUsed: false,
      attempts: [],
    },
  };
}

export function parseAndValidateSkillGapResponse(
  rawText: string,
  careerId: string,
  generatedAt: string
): SkillGapReport {
  const parsed = parseJsonObject(rawText, "skill-gap analysis");

  const readinessSummary =
    typeof parsed.readinessSummary === "string" ? parsed.readinessSummary.trim() : "";
  if (!readinessSummary || !Array.isArray(parsed.items)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini skill-gap response omitted required summary or items."
    );
  }

  const validatedItems: SkillGapItem[] = [];
  for (const item of parsed.items) {
    if (!isPlainObject(item)) continue;
    const skillId = typeof item.skillId === "string" ? item.skillId.trim() : "";
    const skillName = typeof item.skillName === "string" ? item.skillName.trim() : "";
    const category: SkillCategory =
      typeof item.category === "string" && VALID_SKILL_CATEGORIES.has(item.category as SkillCategory)
        ? (item.category as SkillCategory)
        : "core-cs";
    const status =
      typeof item.status === "string" && VALID_GAP_STATUSES.has(item.status as SkillGapStatus)
        ? (item.status as SkillGapStatus)
        : null;
    const currentLevel: SkillProficiency =
      typeof item.currentLevel === "string" &&
      VALID_CURRENT_LEVELS.has(item.currentLevel as SkillProficiency)
        ? (item.currentLevel as SkillProficiency)
        : "none";
    const targetLevel = typeof item.targetLevel === "string" ? item.targetLevel.trim() : "";
    const rationale = typeof item.rationale === "string" ? item.rationale.trim() : "";
    const firstStepIdea =
      typeof item.firstStepIdea === "string" ? item.firstStepIdea.trim() : "";

    if (!skillId || !skillName || !status || !targetLevel || !rationale || !firstStepIdea) {
      continue;
    }

    validatedItems.push({
      skillId,
      skillName,
      category,
      status,
      currentLevel,
      targetLevel,
      rationale,
      firstStepIdea,
    });
  }

  if (validatedItems.length < 3) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini returned too few validated skill-gap items."
    );
  }

  const explorationAreas = asNonEmptyStrings(parsed.explorationAreas, 5);
  const resolved = resolveCatalogResourcesByIds(parsed.recommendedResourceIds, {
    maxItems: 6,
    noMatchNotice:
      "No curated catalog entry matched the recommended skill gaps for this track yet.",
  });

  return {
    careerId,
    readinessSummary,
    items: validatedItems,
    explorationAreas,
    recommendedResourceIds: resolved.entries.map((e) => e.id),
    resolvedResources: resolved.entries,
    noVerifiedMatch: resolved.noVerifiedMatch,
    noMatchNotice: resolved.notice,
    generatedAt,
  };
}

export function parseAndValidateRoadmapResponse(
  rawText: string,
  careerId: string,
  generatedAt: string,
  placeholderMeta?: AiExecutionMetadata
): CareerRoadmapResponse {
  const parsed = parseJsonObject(rawText, "career roadmap");
  const horizonLabel = typeof parsed.horizonLabel === "string" ? parsed.horizonLabel.trim() : "";
  const overview = typeof parsed.overview === "string" ? parsed.overview.trim() : "";

  if (!horizonLabel || !overview || !Array.isArray(parsed.phases)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini roadmap response omitted required overview or phases."
    );
  }

  const phases: RoadmapPhase[] = [];
  for (const rawPhase of parsed.phases) {
    if (!isPlainObject(rawPhase)) continue;
    const phaseNumberRaw = Number(rawPhase.phaseNumber);
    const title = typeof rawPhase.title === "string" ? rawPhase.title.trim() : "";
    const durationLabel =
      typeof rawPhase.durationLabel === "string" ? rawPhase.durationLabel.trim() : "";
    const focusSkills = asNonEmptyStrings(rawPhase.focusSkills, 5);
    const milestones = asNonEmptyStrings(rawPhase.milestones, 5);
    const deliverable =
      typeof rawPhase.deliverable === "string" ? rawPhase.deliverable.trim() : "";

    if (
      !Number.isFinite(phaseNumberRaw) ||
      !title ||
      !durationLabel ||
      focusSkills.length === 0 ||
      milestones.length === 0 ||
      !deliverable
    ) {
      continue;
    }

    const phaseResources = resolveCatalogResourcesByIds(rawPhase.resourceIds, {
      allowedKinds: ["learning-resource"],
      maxItems: 4,
    });

    phases.push({
      phaseNumber: Math.max(1, Math.round(phaseNumberRaw)),
      title,
      durationLabel,
      focusSkills,
      milestones,
      deliverable,
      resourceIds: phaseResources.entries.map((e) => e.id),
      resolvedResources: phaseResources.entries,
      noVerifiedMatch: phaseResources.noVerifiedMatch,
    });
  }

  if (phases.length < 2 || phases.length > 5) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini roadmap response must include 2 to 5 valid phases."
    );
  }

  phases.sort((a, b) => a.phaseNumber - b.phaseNumber);

  const oppResolved = resolveCatalogResourcesByIds(parsed.opportunityIds, {
    allowedKinds: ["opportunity"],
    maxItems: 4,
    noMatchNotice: "No curated student opportunities matched this roadmap directly.",
  });

  const anyPhaseResources = phases.some((p) => p.resolvedResources.length > 0);
  const noVerifiedMatch = !anyPhaseResources && oppResolved.noVerifiedMatch;

  return {
    careerId,
    horizonLabel,
    overview,
    phases,
    opportunityIds: oppResolved.entries.map((e) => e.id),
    resolvedOpportunities: oppResolved.entries,
    noVerifiedMatch,
    noMatchNotice: noVerifiedMatch
      ? "No curated learning resources or opportunities matched this roadmap."
      : oppResolved.notice,
    generatedAt,
    aiMeta: placeholderMeta ?? {
      source: "gemini-primary",
      isAiGenerated: true,
      modelUsed: null,
      primaryModel: "",
      secondaryModel: null,
      fallbackUsed: false,
      attempts: [],
    },
  };
}

export function parseAndValidateLearningPlanResponse(
  rawText: string,
  careerId: string,
  weeklyHoursBudget: number,
  generatedAt: string,
  placeholderMeta?: AiExecutionMetadata
): LearningPlanResponse {
  const parsed = parseJsonObject(rawText, "learning plan");
  const planSummary = typeof parsed.planSummary === "string" ? parsed.planSummary.trim() : "";

  if (!planSummary || !Array.isArray(parsed.modules)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini learning plan response omitted required summary or modules."
    );
  }

  const modules: LearningPlanModule[] = [];
  for (const rawMod of parsed.modules) {
    if (!isPlainObject(rawMod)) continue;
    const modNum = Number(rawMod.moduleNumber);
    const estHours = Number(rawMod.estimatedHours);
    const title = typeof rawMod.title === "string" ? rawMod.title.trim() : "";
    const targetSkill = typeof rawMod.targetSkill === "string" ? rawMod.targetSkill.trim() : "";
    const activities = asNonEmptyStrings(rawMod.activities, 5);
    const checkpoint = typeof rawMod.checkpoint === "string" ? rawMod.checkpoint.trim() : "";

    if (
      !Number.isFinite(modNum) ||
      !Number.isFinite(estHours) ||
      !title ||
      !targetSkill ||
      activities.length === 0 ||
      !checkpoint
    ) {
      continue;
    }

    const resSelection = resolveCatalogResourcesByIds(rawMod.resourceIds, {
      allowedKinds: ["learning-resource"],
      maxItems: 3,
    });

    modules.push({
      moduleNumber: Math.max(1, Math.round(modNum)),
      title,
      targetSkill,
      estimatedHours: Math.max(1, Math.min(80, Math.round(estHours))),
      activities,
      checkpoint,
      resourceIds: resSelection.entries.map((e) => e.id),
      resolvedResources: resSelection.entries,
      noVerifiedMatch: resSelection.noVerifiedMatch,
    });
  }

  if (modules.length < 2 || modules.length > 6) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini learning plan response must include 2 to 6 valid modules."
    );
  }

  modules.sort((a, b) => a.moduleNumber - b.moduleNumber);
  const noVerifiedMatch = modules.every((m) => m.resolvedResources.length === 0);

  return {
    careerId,
    weeklyHoursBudget,
    planSummary,
    modules,
    noVerifiedMatch,
    noMatchNotice: noVerifiedMatch
      ? "No curated catalog learning resources matched the modules in this plan."
      : undefined,
    generatedAt,
    aiMeta: placeholderMeta ?? {
      source: "gemini-primary",
      isAiGenerated: true,
      modelUsed: null,
      primaryModel: "",
      secondaryModel: null,
      fallbackUsed: false,
      attempts: [],
    },
  };
}

export function parseAndValidateCareerAgentResponse(
  rawText: string,
  generatedAt: string,
  placeholderMeta?: AiExecutionMetadata
): CareerAgentResponse {
  const parsed = parseJsonObject(rawText, "AI Career Agent response");
  const replySummary = typeof parsed.replySummary === "string" ? parsed.replySummary.trim() : "";
  const directAnswer = typeof parsed.directAnswer === "string" ? parsed.directAnswer.trim() : "";
  const groundingNote = typeof parsed.groundingNote === "string" ? parsed.groundingNote.trim() : "";
  const actionSteps = asNonEmptyStrings(parsed.actionSteps, 5);

  if (!replySummary || !directAnswer || !groundingNote || actionSteps.length === 0) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Gemini Career Agent response omitted required answer or action steps."
    );
  }

  const referencedCareerIds = Array.from(
    new Set(
      asNonEmptyStrings(parsed.referencedCareerIds, 5).filter((id) => VALID_CAREER_IDS.has(id))
    )
  );

  const resSelection = resolveCatalogResourcesByIds(parsed.resourceIds, {
    allowedKinds: ["learning-resource"],
    maxItems: 4,
  });
  const oppSelection = resolveCatalogResourcesByIds(parsed.opportunityIds, {
    allowedKinds: ["opportunity"],
    maxItems: 3,
  });

  const noVerifiedMatch = resSelection.noVerifiedMatch && oppSelection.noVerifiedMatch;

  return {
    replySummary,
    directAnswer,
    actionSteps,
    referencedCareerIds,
    resourceIds: resSelection.entries.map((e) => e.id),
    resolvedResources: resSelection.entries,
    opportunityIds: oppSelection.entries.map((e) => e.id),
    resolvedOpportunities: oppSelection.entries,
    noVerifiedMatch,
    noMatchNotice: noVerifiedMatch
      ? "No curated catalog resource or opportunity directly matched this question."
      : undefined,
    groundingNote,
    generatedAt,
    aiMeta: placeholderMeta ?? {
      source: "gemini-primary",
      isAiGenerated: true,
      modelUsed: null,
      primaryModel: "",
      secondaryModel: null,
      fallbackUsed: false,
      attempts: [],
    },
  };
}

export function getPromptCatalogIndex(): Array<{
  id: string;
  kind: string;
  title: string;
  provider: string;
  careerIds: string[];
  skillTags: string[];
  level: string;
  cost: string;
}> {
  return CURATED_LEARNING_CATALOG.map((entry) => ({
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    provider: entry.provider,
    careerIds: entry.careerIds,
    skillTags: entry.skillTags,
    level: entry.level,
    cost: entry.cost,
  }));
}
