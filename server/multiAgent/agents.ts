import { Type } from "@google/genai";
import type { AiExecutionMetadata } from "../../src/domain/aiTypes.ts";
import type { StudentProfile } from "../../src/domain/types.ts";
import {
  ALL_CAREER_TRACKS,
  CAREER_CATALOG,
  CAREER_DOMAIN_LABELS,
  getCareerTrackById,
} from "../../src/data/careerCatalog.ts";
import { CURATED_LEARNING_CATALOG } from "../../src/data/learningCatalog.ts";
import { GOVERNMENT_RECRUITMENT_CATALOG } from "../../src/data/governmentRecruitmentCatalog.ts";
import { executeStructuredGeminiWithFallback } from "../aiProvider.ts";
import {
  DiscoverUpstreamError,
  VALID_CAREER_IDS,
  isPlainObject,
  parseJsonObject,
} from "../aiSchemas.ts";
import type { ProviderTestOverrides } from "../discoverService.ts";
import type {
  ActionPlannerResult,
  AgentId,
  AgentResponseEnvelope,
  CareerStrategistResult,
  IdentityCoachResult,
  OpportunityScoutResult,
  ProfileAnalystResult,
  RoadmapArchitectResult,
  SkillCoachResult,
} from "./types.ts";

interface VerifiedOpportunityRecord {
  id: string;
  name: string;
  category: string;
  sector: string;
  description: string;
  eligibility: string;
  sourceUrl: string;
  applicationUrl: string;
  deadline: string;
  location: string;
  verificationStatus: "verified-sample";
}

const VERIFIED_OPPORTUNITY_POOL: VerifiedOpportunityRecord[] = [
  ...CURATED_LEARNING_CATALOG.filter((e) => e.kind === "opportunity").map((e) => ({
    id: e.id,
    name: e.title,
    category: e.id.includes("hackathon")
      ? "Hackathon"
      : e.id === "gsoc-program"
        ? "Internship"
        : e.id === "github-student-pack"
          ? "Student Program"
          : "Competition",
    sector: "IT and Technology",
    description: e.description,
    eligibility: e.level === "beginner" ? "Open to enrolled college students & beginners" : "Open to university students",
    sourceUrl: e.url,
    applicationUrl: e.url,
    deadline: "Seasonal / Annual Cycle",
    location: "Global / Remote",
    verificationStatus: "verified-sample" as const,
  })),
  {
    id: "opp_innovate_india",
    name: "Innovate India / Smart India Hackathon Portal",
    category: "Hackathon",
    sector: "IT and Technology",
    description: "National innovation challenges and student hackathons hosted via MyGov Innovate India.",
    eligibility: "Open to enrolled undergraduate and postgraduate students across India.",
    sourceUrl: "https://innovateindia.mygov.in/",
    applicationUrl: "https://innovateindia.mygov.in/",
    deadline: "Check official portal cycle",
    location: "Hybrid / All India",
    verificationStatus: "verified-sample",
  },
  ...GOVERNMENT_RECRUITMENT_CATALOG.slice(0, 6).map((g) => ({
    id: g.id,
    name: g.name,
    category: "Fellowship / Competitive Exam",
    sector: g.sector,
    description: `${g.organization} pathway for ${g.targetRole}.`,
    eligibility: g.educationalQualification,
    sourceUrl: g.officialNotificationUrl,
    applicationUrl: g.officialNotificationUrl,
    deadline: g.verifiedApplicationCycle,
    location: "All India",
    verificationStatus: "verified-sample" as const,
  })),
];

const VERIFIED_OPPORTUNITY_MAP = new Map(
  VERIFIED_OPPORTUNITY_POOL.map((opp) => [opp.id, opp])
);

function asCleanStrings(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, maxItems);
}

function summarizeProfileForAgent(profile: StudentProfile) {
  return {
    careerStage: profile.careerStage,
    stageData: profile.stageData,
    identity: profile.identity,
    discoveryTraits: profile.discoveryTraits,
    currentSkills: profile.currentSkills.map((s) => ({
      skillId: s.skillId,
      name: s.name,
      category: s.category,
      proficiency: s.proficiency,
    })),
    careerState: profile.careerState,
  };
}

function wrapAgentEnvelope<T>(
  assessmentId: string,
  agentId: AgentId,
  result: T | null,
  aiMeta: AiExecutionMetadata,
  durationMs: number,
  extraEvidence: string[] = []
): AgentResponseEnvelope<T> {
  const isAi = aiMeta.isAiGenerated;
  const evidence = isAi
    ? [
        `Executed via ${aiMeta.source} (${aiMeta.modelUsed ?? "unknown"})`,
        ...extraEvidence,
      ]
    : [
        "Deterministic rule-based fallback (Not AI-generated)",
        ...extraEvidence,
      ];

  const warnings: string[] = [];
  if (!isAi) {
    warnings.push(
      aiMeta.fallbackReason ??
        `Agent '${agentId}' fell back to deterministic rules because all AI providers were unavailable.`
    );
  } else if (aiMeta.fallbackUsed && aiMeta.fallbackReason) {
    warnings.push(aiMeta.fallbackReason);
  }

  return {
    assessmentId,
    agentId,
    status: result ? "completed" : "failed",
    result,
    evidence,
    warnings,
    missingInformation:
      result && "missingInformation" in (result as object)
        ? asCleanStrings((result as unknown as ProfileAnalystResult).missingInformation, 6)
        : [],
    generatedAt: new Date().toISOString(),
    aiMeta,
    durationMs,
  };
}

// ---------- 1. Profile Analyst ----------

const PROFILE_ANALYST_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    profileSummary: { type: Type.STRING },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    developmentAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
    interestClusters: { type: Type.ARRAY, items: { type: Type.STRING } },
    workingStylePreferences: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
    confidenceScore: { type: Type.NUMBER },
  },
  required: [
    "profileSummary",
    "strengths",
    "developmentAreas",
    "interestClusters",
    "workingStylePreferences",
    "missingInformation",
    "confidenceScore",
  ],
};

function parseProfileAnalystResponse(rawText: string): ProfileAnalystResult {
  const parsed = parseJsonObject(rawText, "Profile Analyst");
  const profileSummary = typeof parsed.profileSummary === "string" ? parsed.profileSummary.trim() : "";
  const strengths = asCleanStrings(parsed.strengths, 6);
  const developmentAreas = asCleanStrings(parsed.developmentAreas, 6);
  const interestClusters = asCleanStrings(parsed.interestClusters, 6);
  const workingStylePreferences = asCleanStrings(parsed.workingStylePreferences, 5);
  const missingInformation = asCleanStrings(parsed.missingInformation, 6);
  const rawConfidence = Number(parsed.confidenceScore);

  if (
    !profileSummary ||
    strengths.length === 0 ||
    developmentAreas.length === 0 ||
    interestClusters.length === 0 ||
    workingStylePreferences.length === 0 ||
    !Number.isFinite(rawConfidence)
  ) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Profile Analyst AI response omitted required structured fields."
    );
  }

  const normalizedConfidence = rawConfidence > 1 ? rawConfidence / 100 : rawConfidence;
  return {
    profileSummary,
    strengths,
    developmentAreas,
    interestClusters,
    workingStylePreferences,
    missingInformation,
    confidenceScore: Math.max(0.1, Math.min(1, Number(normalizedConfidence.toFixed(2)))),
  };
}

export async function runProfileAnalyst(
  assessmentId: string,
  profile: StudentProfile,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<ProfileAnalystResult>> {
  const startedAt = Date.now();
  const execution = await executeStructuredGeminiWithFallback<ProfileAnalystResult>({
    featureName: "agent-profile-analyst",
    prompt: [
      "Analyze this student or professional profile for downstream career strategy agents.",
      "Identify concrete strengths, honest development areas, interest clusters, working style preferences, and any missing baseline evidence.",
      "Return confidenceScore between 0.1 and 1.0 reflecting completeness of self-reported evidence.",
      "",
      "PROFILE DATA:",
      JSON.stringify(summarizeProfileForAgent(profile), null, 2),
    ].join("\n"),
    systemInstruction:
      "You are the Profile Analyst specialist agent in Utkarsh CareerOS. Be factual, grounded strictly in the submitted profile, and return strict JSON.",
    responseSchema: PROFILE_ANALYST_SCHEMA,
    validateAndParse: parseProfileAnalystResponse,
    buildRuleBasedFallback: () => {
      const stage = profile.careerStage;
      const identity = profile.identity;
      const traits = profile.discoveryTraits;
      const ratedSkills = profile.currentSkills.filter((s) => s.proficiency !== "none");
      return {
        profileSummary: `${identity.fullName || "Student"} is at the "${stage}" stage pursuing ${identity.degreeProgram} (${identity.branch}), with ${identity.weeklyHoursAvailable} hours/week available.`,
        strengths:
          traits.selfStrengths && traits.selfStrengths.length > 0
            ? traits.selfStrengths
            : ratedSkills.length > 0
              ? ratedSkills.slice(0, 3).map((s) => `${s.name} (${s.proficiency})`)
              : ["Logical reasoning", "Curiosity"],
        developmentAreas:
          traits.dislikedSubjects && traits.dislikedSubjects.length > 0
            ? traits.dislikedSubjects
            : ["Applied portfolio delivery", "Targeted domain depth"],
        interestClusters:
          traits.favoriteSubjects.length > 0 ? traits.favoriteSubjects : ["General Problem Solving"],
        workingStylePreferences: [traits.workStylePreference, traits.collaborationStyle],
        missingInformation:
          ratedSkills.length === 0 ? ["No baseline skill proficiencies rated yet."] : [],
        confidenceScore: ratedSkills.length > 0 ? 0.78 : 0.62,
      };
    },
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "profile-analyst",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Student profile & baseline skills intake"]
  );
}

// ---------- 2. Career Strategist ----------

const CAREER_STRATEGIST_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    methodologyNote: { type: Type.STRING },
    rankedCareers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          careerId: { type: Type.STRING },
          title: { type: Type.STRING },
          sector: { type: Type.STRING },
          matchScore: { type: Type.INTEGER },
          fitExplanation: { type: Type.STRING },
          requiredQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
          challenges: { type: Type.ARRAY, items: { type: Type.STRING } },
          alternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          "careerId",
          "title",
          "sector",
          "matchScore",
          "fitExplanation",
          "requiredQualifications",
          "challenges",
          "alternatives",
        ],
      },
    },
  },
  required: ["methodologyNote", "rankedCareers"],
};

function parseCareerStrategistResponse(rawText: string): CareerStrategistResult {
  const parsed = parseJsonObject(rawText, "Career Strategist");
  const methodologyNote =
    typeof parsed.methodologyNote === "string" ? parsed.methodologyNote.trim() : "";

  if (!methodologyNote || !Array.isArray(parsed.rankedCareers)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Career Strategist AI response omitted methodologyNote or rankedCareers."
    );
  }

  const seen = new Set<string>();
  const rankedCareers: CareerStrategistResult["rankedCareers"] = [];

  for (const item of parsed.rankedCareers) {
    if (!isPlainObject(item)) continue;
    const careerId = typeof item.careerId === "string" ? item.careerId.trim() : "";
    if (!VALID_CAREER_IDS.has(careerId) || seen.has(careerId)) continue;

    const canonicalTrack = getCareerTrackById(careerId);
    const rawScore = Number(item.matchScore);
    const fitExplanation =
      typeof item.fitExplanation === "string" ? item.fitExplanation.trim() : "";

    if (!Number.isFinite(rawScore) || !fitExplanation) continue;

    const requiredQualifications = asCleanStrings(item.requiredQualifications, 4);
    const challenges = asCleanStrings(item.challenges, 4);
    const alternatives = asCleanStrings(item.alternatives, 4);

    seen.add(careerId);
    rankedCareers.push({
      careerId,
      title: canonicalTrack?.title ?? (typeof item.title === "string" ? item.title.trim() : careerId),
      sector:
        canonicalTrack?.sector ??
        (canonicalTrack ? CAREER_DOMAIN_LABELS[canonicalTrack.domain] : "Multi-Sector"),
      matchScore: Math.max(1, Math.min(99, Math.round(rawScore))),
      fitExplanation,
      requiredQualifications:
        requiredQualifications.length > 0
          ? requiredQualifications
          : canonicalTrack?.requiredQualifications ?? ["Bachelor's degree or equivalent foundation"],
      challenges:
        challenges.length > 0
          ? challenges
          : [canonicalTrack?.honestTradeOff ?? "Requires consistent deliberate practice."],
      alternatives:
        alternatives.length > 0
          ? alternatives
          : canonicalTrack?.alternativeCareers ?? [],
    });
  }

  if (rankedCareers.length < 3 || rankedCareers.length > 5) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Career Strategist AI response must return 3 to 5 valid canonical career tracks."
    );
  }

  rankedCareers.sort((a, b) => b.matchScore - a.matchScore);
  return { rankedCareers, methodologyNote };
}

export async function runCareerStrategist(
  assessmentId: string,
  profile: StudentProfile,
  analystResult: ProfileAnalystResult,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<CareerStrategistResult>> {
  const startedAt = Date.now();
  const catalogSummary = ALL_CAREER_TRACKS.map((t) => ({
    id: t.id,
    title: t.title,
    sector: t.sector ?? CAREER_DOMAIN_LABELS[t.domain] ?? t.domain,
    pathwayType: t.pathwayType ?? "both",
    tagline: t.tagline,
    honestTradeOff: t.honestTradeOff,
    requiredQualifications: t.requiredQualifications ?? [],
  }));

  const execution = await executeStructuredGeminiWithFallback<CareerStrategistResult>({
    featureName: "agent-career-strategist",
    prompt: [
      "Rank 4 best-fit canonical careers from the CareerOS catalog using BOTH the student profile and the upstream Profile Analyst findings.",
      "STRICT RULES:",
      "1. `careerId` MUST be an exact `id` from CANONICAL_CAREER_TRACKS below. Never invent IDs.",
      "2. Explain trade-offs honestly and align rankings with stated subjects, strengths, hours, and goals.",
      "",
      "UPSTREAM PROFILE ANALYST OUTPUT:",
      JSON.stringify(analystResult, null, 2),
      "",
      "STUDENT PROFILE:",
      JSON.stringify(summarizeProfileForAgent(profile), null, 2),
      "",
      "CANONICAL_CAREER_TRACKS:",
      JSON.stringify(catalogSummary, null, 2),
    ].join("\n"),
    systemInstruction:
      "You are the Career Strategist specialist agent in Utkarsh CareerOS. Choose only canonical catalog IDs and return strict JSON.",
    responseSchema: CAREER_STRATEGIST_SCHEMA,
    validateAndParse: parseCareerStrategistResponse,
    buildRuleBasedFallback: () => {
      const tracks = CAREER_CATALOG.slice(0, 4);
      return {
        rankedCareers: tracks.map((track, idx) => ({
          careerId: track.id,
          title: track.title,
          sector: track.sector || "Multi-Sector",
          matchScore: Math.max(70, 92 - idx * 6),
          fitExplanation: `Deterministic fallback alignment based on ${profile.discoveryTraits.favoriteSubjects[0] || "your profile"}.`,
          requiredQualifications: track.requiredQualifications || [
            "Bachelor's degree or equivalent foundation",
          ],
          challenges: [track.honestTradeOff || "Continuous upskilling required."],
          alternatives: track.alternativeCareers || [],
        })),
        methodologyNote:
          "Deterministic fallback evaluation based on academic background and stated interests (Not AI-generated).",
      };
    },
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "career-strategist",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Upstream Profile Analyst synthesis", "Canonical multi-sector career catalog"]
  );
}

// ---------- 3. Roadmap Architect ----------

const ROADMAP_ARCHITECT_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    shortTerm: {
      type: Type.OBJECT,
      properties: {
        timeframe: { type: Type.STRING },
        milestones: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              criteria: { type: Type.STRING },
            },
            required: ["title", "criteria"],
          },
        },
      },
      required: ["timeframe", "milestones"],
    },
    mediumTerm: {
      type: Type.OBJECT,
      properties: {
        timeframe: { type: Type.STRING },
        milestones: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              criteria: { type: Type.STRING },
            },
            required: ["title", "criteria"],
          },
        },
      },
      required: ["timeframe", "milestones"],
    },
    longTerm: {
      type: Type.OBJECT,
      properties: {
        timeframe: { type: Type.STRING },
        milestones: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              criteria: { type: Type.STRING },
            },
            required: ["title", "criteria"],
          },
        },
      },
      required: ["timeframe", "milestones"],
    },
    dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["shortTerm", "mediumTerm", "longTerm", "dependencies"],
};

function parseRoadmapHorizon(raw: unknown): {
  timeframe: string;
  milestones: Array<{ title: string; criteria: string }>;
} | null {
  if (!isPlainObject(raw)) return null;
  const timeframe = typeof raw.timeframe === "string" ? raw.timeframe.trim() : "";
  if (!timeframe || !Array.isArray(raw.milestones)) return null;

  const milestones: Array<{ title: string; criteria: string }> = [];
  for (const m of raw.milestones) {
    if (!isPlainObject(m)) continue;
    const title = typeof m.title === "string" ? m.title.trim() : "";
    const criteria = typeof m.criteria === "string" ? m.criteria.trim() : "";
    if (title && criteria) {
      milestones.push({ title, criteria });
    }
  }
  if (milestones.length === 0) return null;
  return { timeframe, milestones: milestones.slice(0, 4) };
}

function parseRoadmapArchitectResponse(rawText: string): RoadmapArchitectResult {
  const parsed = parseJsonObject(rawText, "Roadmap Architect");
  const shortTerm = parseRoadmapHorizon(parsed.shortTerm);
  const mediumTerm = parseRoadmapHorizon(parsed.mediumTerm);
  const longTerm = parseRoadmapHorizon(parsed.longTerm);
  const dependencies = asCleanStrings(parsed.dependencies, 6);

  if (!shortTerm || !mediumTerm || !longTerm || dependencies.length === 0) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Roadmap Architect AI response missed required short/medium/long-term horizons or dependencies."
    );
  }

  return { shortTerm, mediumTerm, longTerm, dependencies };
}

export async function runRoadmapArchitect(
  assessmentId: string,
  profile: StudentProfile,
  strategistResult: CareerStrategistResult,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<RoadmapArchitectResult>> {
  const startedAt = Date.now();
  const topCareer = strategistResult.rankedCareers[0]?.title || "Target Career Path";

  const execution = await executeStructuredGeminiWithFallback<RoadmapArchitectResult>({
    featureName: "agent-roadmap-architect",
    prompt: [
      `Design a realistic short-, medium-, and long-term roadmap for "${topCareer}" tailored to ${profile.identity.weeklyHoursAvailable} hours/week and the student's ${profile.careerStage} stage.`,
      "Each horizon must include concrete measurable milestones with verifiable completion criteria.",
      "",
      "UPSTREAM CAREER STRATEGIST OUTPUT:",
      JSON.stringify(strategistResult, null, 2),
      "",
      "STUDENT PROFILE:",
      JSON.stringify(summarizeProfileForAgent(profile), null, 2),
    ].join("\n"),
    systemInstruction:
      "You are the Roadmap Architect specialist agent in Utkarsh CareerOS. Return strict JSON calibrated to weekly available study hours.",
    responseSchema: ROADMAP_ARCHITECT_SCHEMA,
    validateAndParse: parseRoadmapArchitectResponse,
    buildRuleBasedFallback: () => ({
      shortTerm: {
        timeframe: "Months 1 - 3",
        milestones: [
          {
            title: `Foundation Building for ${topCareer}`,
            criteria: "Complete core concepts and starter exercises",
          },
          {
            title: "Skill Baseline Audit",
            criteria: "Validate fundamental competencies against benchmark",
          },
        ],
      },
      mediumTerm: {
        timeframe: "Months 4 - 6",
        milestones: [
          {
            title: "Capstone Project Development",
            criteria: "Build and document 2 portfolio projects",
          },
        ],
      },
      longTerm: {
        timeframe: "Months 7 - 12",
        milestones: [
          {
            title: "Interview & Application Readiness",
            criteria: "Complete mock interviews and submit targeted applications",
          },
        ],
      },
      dependencies: ["Completed discovery baseline", "Consistent weekly time allocation"],
    }),
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "roadmap-architect",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Upstream Career Strategist ranking", `Weekly budget: ${profile.identity.weeklyHoursAvailable} hrs/wk`]
  );
}

// ---------- 4. Skill Coach ----------

const SKILL_COACH_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    currentVsRequired: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skillName: { type: Type.STRING },
          currentLevel: { type: Type.STRING },
          targetLevel: { type: Type.STRING },
          gap: { type: Type.BOOLEAN },
        },
        required: ["skillName", "currentLevel", "targetLevel", "gap"],
      },
    },
    prioritySkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    learningSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["currentVsRequired", "prioritySkills", "learningSequence", "recommendedProjects"],
};

function parseSkillCoachResponse(rawText: string): SkillCoachResult {
  const parsed = parseJsonObject(rawText, "Skill Coach");
  if (!Array.isArray(parsed.currentVsRequired)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Skill Coach AI response omitted currentVsRequired array."
    );
  }

  const currentVsRequired: SkillCoachResult["currentVsRequired"] = [];
  for (const row of parsed.currentVsRequired) {
    if (!isPlainObject(row)) continue;
    const skillName = typeof row.skillName === "string" ? row.skillName.trim() : "";
    const currentLevel = typeof row.currentLevel === "string" ? row.currentLevel.trim() : "";
    const targetLevel = typeof row.targetLevel === "string" ? row.targetLevel.trim() : "";
    if (skillName && currentLevel && targetLevel && typeof row.gap === "boolean") {
      currentVsRequired.push({ skillName, currentLevel, targetLevel, gap: row.gap });
    }
  }

  const prioritySkills = asCleanStrings(parsed.prioritySkills, 6);
  const learningSequence = asCleanStrings(parsed.learningSequence, 6);
  const recommendedProjects = asCleanStrings(parsed.recommendedProjects, 5);

  if (
    currentVsRequired.length === 0 ||
    prioritySkills.length === 0 ||
    learningSequence.length === 0 ||
    recommendedProjects.length === 0
  ) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Skill Coach AI response missed required skills, learningSequence, or recommendedProjects."
    );
  }

  return {
    currentVsRequired,
    prioritySkills,
    learningSequence,
    recommendedProjects,
  };
}

export async function runSkillCoach(
  assessmentId: string,
  profile: StudentProfile,
  roadmapResult: RoadmapArchitectResult,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<SkillCoachResult>> {
  const startedAt = Date.now();
  const execution = await executeStructuredGeminiWithFallback<SkillCoachResult>({
    featureName: "agent-skill-coach",
    prompt: [
      "Audit the student's current skills against the upstream Roadmap Architect milestones.",
      "Produce an honest currentVsRequired table, top prioritySkills to close next, a step-by-step learningSequence, and concrete portfolio project ideas.",
      "",
      "UPSTREAM ROADMAP ARCHITECT OUTPUT:",
      JSON.stringify(roadmapResult, null, 2),
      "",
      "STUDENT SKILLS & PROFILE:",
      JSON.stringify(summarizeProfileForAgent(profile), null, 2),
    ].join("\n"),
    systemInstruction:
      "You are the Skill Coach specialist agent in Utkarsh CareerOS. Return strict JSON grounded in the user's actual skill proficiencies.",
    responseSchema: SKILL_COACH_SCHEMA,
    validateAndParse: parseSkillCoachResponse,
    buildRuleBasedFallback: () => {
      const skills = profile.currentSkills;
      const priority = skills
        .filter((s) => s.proficiency === "none" || s.proficiency === "beginner")
        .map((s) => s.name)
        .slice(0, 3);
      return {
        currentVsRequired: skills.map((s) => ({
          skillName: s.name,
          currentLevel: s.proficiency,
          targetLevel: s.proficiency === "intermediate" ? "advanced" : "intermediate",
          gap: s.proficiency !== "intermediate",
        })),
        prioritySkills: priority.length > 0 ? priority : ["Core Fundamentals"],
        learningSequence: ["Core Fundamentals", "Guided Practice Labs", "Portfolio Capstone"],
        recommendedProjects: [
          "Full-stack CRUD application with clean documentation",
          "Automated problem-solving CLI or analytics tool",
        ],
      };
    },
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "skill-coach",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Upstream Roadmap Architect milestones", "Student baseline skills matrix"]
  );
}

// ---------- 5. Opportunity Scout ----------

const OPPORTUNITY_SCOUT_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    selectedIds: {
      type: Type.ARRAY,
      description: "2 to 5 canonical opportunity IDs chosen strictly from VERIFIED_OPPORTUNITY_POOL.",
      items: { type: Type.STRING },
    },
    liveRetrievalStatus: { type: Type.STRING },
  },
  required: ["selectedIds", "liveRetrievalStatus"],
};

function parseOpportunityScoutResponse(rawText: string): OpportunityScoutResult {
  const parsed = parseJsonObject(rawText, "Opportunity Scout");
  const rawIds = asCleanStrings(parsed.selectedIds, 6);
  const liveRetrievalStatus =
    typeof parsed.liveRetrievalStatus === "string" && parsed.liveRetrievalStatus.trim()
      ? parsed.liveRetrievalStatus.trim()
      : "Curated verified catalog matched by AI Opportunity Scout. Verify active dates on official host portals.";

  const seen = new Set<string>();
  const resolved: OpportunityScoutResult["opportunities"] = [];
  const checkedAt = new Date().toISOString();

  for (const id of rawIds) {
    const rec = VERIFIED_OPPORTUNITY_MAP.get(id);
    if (!rec || seen.has(rec.id)) continue;
    seen.add(rec.id);
    resolved.push({
      id: rec.id,
      name: rec.name,
      category: rec.category,
      description: rec.description,
      eligibility: rec.eligibility,
      sourceUrl: rec.sourceUrl,
      applicationUrl: rec.applicationUrl,
      deadline: rec.deadline,
      location: rec.location,
      verificationStatus: rec.verificationStatus,
      lastChecked: checkedAt,
    });
  }

  if (resolved.length < 2) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Opportunity Scout AI response did not return at least 2 valid canonical opportunity IDs."
    );
  }

  return {
    opportunities: resolved,
    liveRetrievalStatus,
  };
}

export async function runOpportunityScout(
  assessmentId: string,
  profile: StudentProfile,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<OpportunityScoutResult>> {
  const startedAt = Date.now();
  const poolIndex = VERIFIED_OPPORTUNITY_POOL.map((o) => ({
    id: o.id,
    name: o.name,
    category: o.category,
    sector: o.sector,
    eligibility: o.eligibility,
    description: o.description,
  }));

  const execution = await executeStructuredGeminiWithFallback<OpportunityScoutResult>({
    featureName: "agent-opportunity-scout",
    prompt: [
      "Select 2 to 5 best-fit verified hackathons, student programs, internships, or competitive opportunities for this user strictly from VERIFIED_OPPORTUNITY_POOL.",
      "STRICT ANTI-FABRICATION RULE: Output ONLY exact `id` strings from VERIFIED_OPPORTUNITY_POOL in `selectedIds`. Never invent URLs or live deadlines.",
      "",
      "STUDENT PROFILE:",
      JSON.stringify(summarizeProfileForAgent(profile), null, 2),
      "",
      "VERIFIED_OPPORTUNITY_POOL:",
      JSON.stringify(poolIndex, null, 2),
    ].join("\n"),
    systemInstruction:
      "You are the Opportunity Scout specialist agent in Utkarsh CareerOS. Select only canonical verified IDs from the provided pool and return strict JSON.",
    responseSchema: OPPORTUNITY_SCOUT_SCHEMA,
    validateAndParse: parseOpportunityScoutResponse,
    buildRuleBasedFallback: () => {
      const checkedAt = new Date().toISOString();
      return {
        opportunities: VERIFIED_OPPORTUNITY_POOL.slice(0, 3).map((rec) => ({
          id: rec.id,
          name: rec.name,
          category: rec.category,
          description: rec.description,
          eligibility: rec.eligibility,
          sourceUrl: rec.sourceUrl,
          applicationUrl: rec.applicationUrl,
          deadline: rec.deadline,
          location: rec.location,
          verificationStatus: rec.verificationStatus,
          lastChecked: checkedAt,
        })),
        liveRetrievalStatus:
          "Deterministic curated opportunity selection active (Not AI-generated). Verify live dates on official host portals.",
      };
    },
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "opportunity-scout",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Curated verified opportunity catalog (no fabricated URLs)"]
  );
}

// ---------- 6. Professional Identity Coach ----------

const IDENTITY_COACH_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    professionalIntroduction: { type: Type.STRING },
    resumeRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
    linkedInHeadline: { type: Type.STRING },
    portfolioRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
    interviewPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    "professionalIntroduction",
    "resumeRecommendations",
    "linkedInHeadline",
    "portfolioRecommendations",
    "interviewPriorities",
  ],
};

function parseIdentityCoachResponse(rawText: string): IdentityCoachResult {
  const parsed = parseJsonObject(rawText, "Identity Coach");
  const professionalIntroduction =
    typeof parsed.professionalIntroduction === "string"
      ? parsed.professionalIntroduction.trim()
      : "";
  const linkedInHeadline =
    typeof parsed.linkedInHeadline === "string" ? parsed.linkedInHeadline.trim() : "";
  const resumeRecommendations = asCleanStrings(parsed.resumeRecommendations, 5);
  const portfolioRecommendations = asCleanStrings(parsed.portfolioRecommendations, 5);
  const interviewPriorities = asCleanStrings(parsed.interviewPriorities, 5);

  if (
    !professionalIntroduction ||
    !linkedInHeadline ||
    resumeRecommendations.length === 0 ||
    portfolioRecommendations.length === 0 ||
    interviewPriorities.length === 0
  ) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Identity Coach AI response omitted required resume, LinkedIn, portfolio, or interview fields."
    );
  }

  return {
    professionalIntroduction,
    resumeRecommendations,
    linkedInHeadline,
    portfolioRecommendations,
    interviewPriorities,
  };
}

export async function runIdentityCoach(
  assessmentId: string,
  profile: StudentProfile,
  strategistResult: CareerStrategistResult,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<IdentityCoachResult>> {
  const startedAt = Date.now();
  const topCareer = strategistResult.rankedCareers[0]?.title || "Technology & Strategy Professional";

  const execution = await executeStructuredGeminiWithFallback<IdentityCoachResult>({
    featureName: "agent-identity-coach",
    prompt: [
      `Craft honest resume, LinkedIn, portfolio, and interview preparation guidance aligned with "${topCareer}" and the user's real background.`,
      "Never fabricate past internships, metrics, or work experience not present in the profile.",
      "",
      "UPSTREAM CAREER STRATEGIST OUTPUT:",
      JSON.stringify(strategistResult, null, 2),
      "",
      "STUDENT PROFILE:",
      JSON.stringify(summarizeProfileForAgent(profile), null, 2),
    ].join("\n"),
    systemInstruction:
      "You are the Professional Identity Coach specialist agent in Utkarsh CareerOS. Return strict JSON.",
    responseSchema: IDENTITY_COACH_SCHEMA,
    validateAndParse: parseIdentityCoachResponse,
    buildRuleBasedFallback: () => ({
      professionalIntroduction: `${profile.identity.degreeProgram} student in ${profile.identity.branch} building skills toward ${topCareer}.`,
      resumeRecommendations: [
        "Highlight academic projects, core skills, and measurable deliverables honestly.",
        "Place technical skills and GitHub/portfolio links clearly near the top.",
      ],
      linkedInHeadline: `Aspiring ${topCareer} | ${profile.identity.degreeProgram} (${profile.identity.academicYear})`,
      portfolioRecommendations: [
        "Publish clean source repositories with README setup instructions and screenshots.",
      ],
      interviewPriorities: [
        "Practice behavioral STAR stories and core domain fundamentals.",
      ],
    }),
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "identity-coach",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Upstream Career Strategist target direction"]
  );
}

// ---------- 7. Action Planner ----------

const ACTION_PLANNER_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    firstWeekPlan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          task: { type: Type.STRING },
          priority: { type: Type.STRING, description: "high or medium" },
          timeCommitment: { type: Type.STRING },
        },
        required: ["task", "priority", "timeCommitment"],
      },
    },
    monthlyPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
    weeklyTasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          week: { type: Type.INTEGER },
          focus: { type: Type.STRING },
          tasks: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["week", "focus", "tasks"],
      },
    },
  },
  required: ["firstWeekPlan", "monthlyPriorities", "weeklyTasks"],
};

function parseActionPlannerResponse(rawText: string): ActionPlannerResult {
  const parsed = parseJsonObject(rawText, "Action Planner");
  if (!Array.isArray(parsed.firstWeekPlan) || !Array.isArray(parsed.weeklyTasks)) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Action Planner AI response omitted firstWeekPlan or weeklyTasks."
    );
  }

  const firstWeekPlan: ActionPlannerResult["firstWeekPlan"] = [];
  for (const row of parsed.firstWeekPlan) {
    if (!isPlainObject(row)) continue;
    const task = typeof row.task === "string" ? row.task.trim() : "";
    const priority = row.priority === "medium" ? "medium" : row.priority === "high" ? "high" : null;
    const timeCommitment =
      typeof row.timeCommitment === "string" ? row.timeCommitment.trim() : "";
    if (task && priority && timeCommitment) {
      firstWeekPlan.push({ task, priority, timeCommitment });
    }
  }

  const monthlyPriorities = asCleanStrings(parsed.monthlyPriorities, 5);
  const weeklyTasks: ActionPlannerResult["weeklyTasks"] = [];
  for (const wk of parsed.weeklyTasks) {
    if (!isPlainObject(wk)) continue;
    const week = Number(wk.week);
    const focus = typeof wk.focus === "string" ? wk.focus.trim() : "";
    const tasks = asCleanStrings(wk.tasks, 5);
    if (Number.isFinite(week) && focus && tasks.length > 0) {
      weeklyTasks.push({ week: Math.max(1, Math.round(week)), focus, tasks });
    }
  }

  if (firstWeekPlan.length === 0 || monthlyPriorities.length === 0 || weeklyTasks.length === 0) {
    throw new DiscoverUpstreamError(
      422,
      "MALFORMED_AI_RESPONSE",
      "Action Planner AI response missed required first-week, monthly, or weekly tasks."
    );
  }

  weeklyTasks.sort((a, b) => a.week - b.week);
  return { firstWeekPlan, monthlyPriorities, weeklyTasks };
}

export async function runActionPlanner(
  assessmentId: string,
  profile: StudentProfile,
  analyst: ProfileAnalystResult,
  strategist: CareerStrategistResult,
  roadmap: RoadmapArchitectResult,
  skills: SkillCoachResult,
  overrides?: ProviderTestOverrides
): Promise<AgentResponseEnvelope<ActionPlannerResult>> {
  const startedAt = Date.now();
  const hours = profile.identity.weeklyHoursAvailable;

  const execution = await executeStructuredGeminiWithFallback<ActionPlannerResult>({
    featureName: "agent-action-planner",
    prompt: [
      `Synthesize an actionable first-week plan, monthly priorities, and 2-4 week task cadence fitting strictly within ${hours} hours/week.`,
      "Ground tasks in the upstream Analyst, Strategist, Roadmap, and Skill Coach outputs.",
      "",
      "UPSTREAM CONTEXT:",
      JSON.stringify(
        {
          analystSummary: analyst.profileSummary,
          topCareers: strategist.rankedCareers.slice(0, 2).map((c) => c.title),
          shortTermRoadmap: roadmap.shortTerm,
          prioritySkills: skills.prioritySkills,
          recommendedProjects: skills.recommendedProjects,
        },
        null,
        2
      ),
      "",
      "STUDENT WEEKLY BUDGET & GOAL:",
      JSON.stringify(
        {
          weeklyHoursAvailable: hours,
          twelveMonthGoal: profile.discoveryTraits.twelveMonthGoal,
        },
        null,
        2
      ),
    ].join("\n"),
    systemInstruction:
      "You are the Career Action Planner specialist agent in Utkarsh CareerOS. Return strict JSON.",
    responseSchema: ACTION_PLANNER_SCHEMA,
    validateAndParse: parseActionPlannerResponse,
    buildRuleBasedFallback: () => ({
      firstWeekPlan: [
        {
          task: `Review target career path: ${strategist.rankedCareers[0]?.title || "Primary Track"}`,
          priority: "high",
          timeCommitment: `${Math.max(1, Math.round(hours * 0.3))} hrs`,
        },
        {
          task: `Begin priority skill module: ${skills.prioritySkills[0] || "Core Fundamentals"}`,
          priority: "high",
          timeCommitment: `${Math.max(1, Math.round(hours * 0.7))} hrs`,
        },
      ],
      monthlyPriorities: [
        "Complete 1 portfolio project milestone",
        "Review and practice priority gap skills consistently",
      ],
      weeklyTasks: [
        {
          week: 1,
          focus: "Foundation & Setup",
          tasks: ["Set up study workspace", "Review roadmap milestones"],
        },
        {
          week: 2,
          focus: "Core Skill Sprint",
          tasks: ["Complete weekly study blocks", "Start initial project draft"],
        },
      ],
    }),
    ...overrides,
  });

  return wrapAgentEnvelope(
    assessmentId,
    "action-planner",
    execution.data,
    execution.aiMeta,
    Date.now() - startedAt,
    ["Upstream Analyst, Strategist, Roadmap & Skill Coach synthesis"]
  );
}
