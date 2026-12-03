import type { AiExecutionSource } from "../../src/domain/aiTypes.ts";
import { CAREER_DOMAIN_LABELS, getCareerTrackById } from "../../src/data/careerCatalog.ts";
import { CURATED_LEARNING_CATALOG } from "../../src/data/learningCatalog.ts";
import { computeCareerReadinessScore } from "../../src/domain/careerIntelligence.ts";
import {
  buildGenerationMetadata,
  formatAcademicYearLabel,
  resolveAuthoritativeTargetCareer,
} from "../../src/domain/profileSync.ts";
import {
  CAREER_STAGE_LABELS,
  type ReportAgentId,
  type ReportProvenanceType,
  type ReportSectionMeta,
  type StudentProfile,
} from "../../src/domain/types.ts";
import type {
  ActionPlannerResult,
  AgentId,
  AgentProvenanceSummary,
  AgentResponseEnvelope,
  AssessmentAiSummary,
  CareerStrategistResult,
  ConsolidatedCareerReport,
  IdentityCoachResult,
  OpportunityScoutResult,
  ProfileAnalystResult,
  RoadmapArchitectResult,
  SkillCoachResult,
} from "./types.ts";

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
  const targetTrack = authTarget.track;
  const yearLabel = formatAcademicYearLabel(profile.identity.academicYear);
  const stageLabel = CAREER_STAGE_LABELS[profile.careerStage || "undergraduate"];
  const weeklyHours = profile.identity.weeklyHoursAvailable;
  const profileVersion = profile.profileVersion ?? 1;

  const envelopeByAgent: Record<AgentId, AgentResponseEnvelope<any>> = {
    "profile-analyst": agentResults.analyst,
    "career-strategist": agentResults.strategist,
    "roadmap-architect": agentResults.roadmap,
    "skill-coach": agentResults.skills,
    "opportunity-scout": agentResults.opportunities,
    "identity-coach": agentResults.identity,
    "action-planner": agentResults.planner,
  };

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
      warnings.push(
        `Specialist agent '${agentId}' failed (${envelope.error ?? "no structured result returned"}). Dependent sections are flagged below.`
      );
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
          `Agent '${agentId}' used backup AI provider '${source}' (${meta.modelUsed ?? "unknown"}).`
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
        ? `${aiGeneratedCount}/7 agents executed via live AI (${aiSummary.modelsUsed.join(", ") || "mixed"}); ${fallbackCount} used rule-based fallback and ${failedCount} failed.`
        : `All AI providers were unavailable (${fallbackCount} rule-based fallback, ${failedCount} failed); guidance is deterministic rule-based output (Not AI-generated).`;

  // Helper to build rich per-section provenance metadata
  function buildSectionMeta(config: {
    sectionNumber: number;
    title: string;
    purpose: string;
    contributingAgents: ReportAgentId[];
    upstreamAgents?: ReportAgentId[];
    includesDeterministicCalculation: boolean;
    upstreamInputs: string[];
    dependencies: string[];
    sources: string[];
    customNote?: string;
  }): ReportSectionMeta {
    const failedContributors = config.contributingAgents.filter((id) => {
      const env = envelopeByAgent[id];
      return env.status === "failed" || !env.result;
    });
    const fallbackContributors = config.contributingAgents.filter((id) => {
      const env = envelopeByAgent[id];
      return env.status !== "failed" && Boolean(env.result) && !env.aiMeta?.isAiGenerated;
    });
    const aiContributors = config.contributingAgents.filter((id) => {
      const env = envelopeByAgent[id];
      return env.status !== "failed" && Boolean(env.result) && Boolean(env.aiMeta?.isAiGenerated);
    });
    const upstreamDegradedAgents = (config.upstreamAgents ?? []).filter((id) => {
      const env = envelopeByAgent[id];
      return env.status === "failed" || !env.result;
    });

    const affectedByFailure = failedContributors.length > 0 || upstreamDegradedAgents.length > 0;
    const affectedByFallback = fallbackContributors.length > 0;

    let provenanceType: ReportProvenanceType;
    let provenanceLabel: string;

    if (config.contributingAgents.length === 0) {
      provenanceType = "deterministic";
      provenanceLabel = "Deterministic Engine";
    } else if (failedContributors.length === config.contributingAgents.length) {
      provenanceType = "degraded-failed";
      provenanceLabel = `Agent Failure (${failedContributors.join(", ")})`;
    } else if (failedContributors.length > 0) {
      provenanceType = "degraded-failed";
      provenanceLabel = `Partial Failure (${failedContributors.join(", ")} failed)`;
    } else if (aiContributors.length > 0 && (config.includesDeterministicCalculation || fallbackContributors.length > 0)) {
      provenanceType = "mixed-ai-deterministic";
      const models = Array.from(
        new Set(
          aiContributors
            .map((id) => envelopeByAgent[id].aiMeta?.modelUsed)
            .filter((m): m is string => Boolean(m))
        )
      );
      provenanceLabel =
        fallbackContributors.length > 0
          ? `Mixed: Live AI + Fallback (${models.join(", ") || "AI"})`
          : `Live AI + Deterministic (${models.join(", ") || "AI"})`;
    } else if (aiContributors.length > 0) {
      provenanceType = "live-ai";
      const models = Array.from(
        new Set(
          aiContributors
            .map((id) => envelopeByAgent[id].aiMeta?.modelUsed)
            .filter((m): m is string => Boolean(m))
        )
      );
      provenanceLabel = `Live AI (${models.join(", ") || "AI"})`;
    } else {
      provenanceType = "rule-based-fallback";
      provenanceLabel = "Rule-Based Fallback (Not AI)";
    }

    const notes: string[] = [];
    if (failedContributors.length > 0) {
      const errMsgs = failedContributors
        .map((id) => `${id}: ${envelopeByAgent[id].error ?? "execution failed"}`)
        .join("; ");
      notes.push(`Direct contributor failure — ${errMsgs}.`);
    }
    if (upstreamDegradedAgents.length > 0) {
      notes.push(
        `Upstream agent failure (${upstreamDegradedAgents.join(", ")}) reduced context passed into this section.`
      );
    }
    if (config.customNote) {
      notes.push(config.customNote);
    }

    return {
      sectionNumber: config.sectionNumber,
      title: config.title,
      purpose: config.purpose,
      contributingAgents: config.contributingAgents,
      includesDeterministicCalculation: config.includesDeterministicCalculation,
      upstreamInputs: config.upstreamInputs,
      dependencies: config.dependencies,
      provenanceType,
      provenanceLabel,
      affectedByFailure,
      affectedByFallback,
      failedContributors,
      fallbackContributors,
      upstreamDegradedAgents,
      statusNote: notes.length > 0 ? notes.join(" ") : undefined,
      sources: config.sources,
    };
  }

  // Strategist & Target Career Conflict Detection
  const rankedCareers = agentResults.strategist.result?.rankedCareers ?? [];
  const strategistTop = rankedCareers[0] ?? null;
  const pinnedEntryInStrategist = rankedCareers.find((r) => r.careerId === authTarget.careerId);

  const targetVsTopRecommendationConflict =
    strategistTop && strategistTop.careerId !== authTarget.careerId
      ? `Active Target vs. Top Discovery Score Divergence: Your authoritative active target is "${targetTrack.title}" (${
          authTarget.isPinned ? "explicitly pinned" : `derived from ${authTarget.source}`
        }${pinnedEntryInStrategist ? `, Strategist score ${pinnedEntryInStrategist.matchScore}%` : ""}), whereas Career Strategist ranked "${
          strategistTop.title
        }" highest at ${strategistTop.matchScore}%. All Readiness, Roadmap, Skill-Gap, Identity, and Action Plan sections remain anchored to "${targetTrack.title}".`
      : null;

  // Derived data for Section 1 (Executive Summary)
  const keyHighlights: string[] = [];
  if (agentResults.analyst.result?.strengths?.length) {
    keyHighlights.push(`Core Strengths: ${agentResults.analyst.result.strengths.slice(0, 3).join(", ")}.`);
  }
  if (strategistTop) {
    keyHighlights.push(
      `Strategist Top Fit: ${strategistTop.title} (${strategistTop.matchScore}% match, ${strategistTop.sector}).`
    );
  }
  keyHighlights.push(
    `Deterministic Readiness for ${readiness.targetCareerTitle}: ${readiness.overallScore}/100 (${readiness.missingEvidenceTotal.length} evidence gap(s) flagged).`
  );
  if (agentResults.skills.result?.prioritySkills?.length) {
    keyHighlights.push(
      `Priority Skills Next: ${agentResults.skills.result.prioritySkills.slice(0, 3).join(", ")}.`
    );
  }

  const immediateNextActions = (agentResults.planner.result?.firstWeekPlan ?? []).slice(0, 3);

  // Derived data for Section 3 (Strengths & Rated Skills)
  const ratedIntermediate = profile.currentSkills
    .filter((s) => s.proficiency === "intermediate")
    .map((s) => s.name);
  const ratedBeginner = profile.currentSkills
    .filter((s) => s.proficiency === "beginner")
    .map((s) => s.name);
  const unratedCount = profile.currentSkills.filter((s) => s.proficiency === "none").length;

  // Derived data for Section 5 (Detailed Fit Explanations)
  const detailedFits = rankedCareers.map((rec) => {
    const track = getCareerTrackById(rec.careerId);
    return {
      careerId: rec.careerId,
      title: rec.title,
      sector: rec.sector,
      matchScore: rec.matchScore,
      isActiveTarget: rec.careerId === authTarget.careerId,
      fitExplanation: rec.fitExplanation,
      challenges: rec.challenges,
      requiredQualifications: rec.requiredQualifications,
      alternatives: rec.alternatives,
      honestTradeOff: track?.honestTradeOff,
    };
  });

  // Derived data for Section 7 (Recommended Education & Career Pathways)
  const stageGuide = targetTrack.stageGuides?.[profile.careerStage] ?? null;
  const domainLabel = CAREER_DOMAIN_LABELS[targetTrack.domain] ?? targetTrack.domain;
  const defaultEduPathways = [
    `${profile.identity.degreeProgram} (${profile.identity.branch || domainLabel}) core coursework aligned with ${yearLabel} academic milestones`,
    `Build verified practical artifacts for ${targetTrack.title}: ${targetTrack.coreSkills
      .filter((s) => s.priority !== "stretch")
      .slice(0, 3)
      .map((s) => s.name)
      .join(", ")}`,
    `Progress toward entry roles: ${targetTrack.entryRoles.slice(0, 3).join(", ")}`,
  ];
  const educationPathway =
    targetTrack.educationPathway && targetTrack.educationPathway.length > 0
      ? targetTrack.educationPathway
      : defaultEduPathways;
  const requiredQualifications =
    targetTrack.requiredQualifications && targetTrack.requiredQualifications.length > 0
      ? targetTrack.requiredQualifications
      : pinnedEntryInStrategist?.requiredQualifications ?? [
          `${profile.identity.degreeProgram} or equivalent foundational domain credential`,
        ];
  const privateOpportunities =
    targetTrack.privateOpportunities && targetTrack.privateOpportunities.length > 0
      ? targetTrack.privateOpportunities
      : targetTrack.entryRoles;
  const governmentOpportunities = targetTrack.governmentOpportunities ?? [];
  const officialExams = targetTrack.officialExams ?? [];
  const strategistAlternatives = Array.from(
    new Set(rankedCareers.flatMap((c) => c.alternatives ?? []))
  ).slice(0, 6);
  const pathwaySummaryList = [
    ...(stageGuide ? [`${stageGuide.stageName} Pathway: ${stageGuide.recommendedPathway}`] : []),
    ...educationPathway,
    ...(officialExams.length > 0 ? [`Key Credentials / Exams: ${officialExams.join(", ")}`] : []),
    ...(governmentOpportunities.length > 0
      ? [`Public Sector / Govt Routes: ${governmentOpportunities.join(", ")}`]
      : []),
  ];

  // Derived data for Section 10 (Curated Learning Resources)
  const gapSkillIds = new Set(targetTrack.coreSkills.map((s) => s.skillId));
  const curatedResources = CURATED_LEARNING_CATALOG.filter(
    (entry) =>
      entry.kind === "learning-resource" &&
      (entry.careerIds.includes(authTarget.careerId) ||
        entry.skillTags.some((tag) => gapSkillIds.has(tag)))
  )
    .slice(0, 5)
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      provider: entry.provider,
      level: entry.level,
      cost: entry.cost,
      url: entry.url,
      description: entry.description,
    }));

  // Derived data for Section 11 (Project & Portfolio Recommendations)
  const combinedProjects = agentResults.skills.result?.recommendedProjects ?? [];
  const portfolioGuidance = agentResults.identity.result?.portfolioRecommendations ?? [];
  const catalogStarterProjects = targetTrack.firstYearProjects ?? [];

  // Derived data for Section 12 & 13 (Opportunities)
  const allScoutedOpportunities = agentResults.opportunities.result?.opportunities ?? [];
  const internshipHackathonList = allScoutedOpportunities.filter(
    (o) => o.category === "Hackathon" || o.category === "Internship"
  );
  const competitionScholarshipList = allScoutedOpportunities.filter(
    (o) => o.category !== "Hackathon" && o.category !== "Internship"
  );

  const oppRetrievalStatus =
    agentResults.opportunities.result?.liveRetrievalStatus ??
    "Opportunity Scout did not return retrieval status.";

  const sec12EmptyNotice =
    agentResults.opportunities.status === "failed"
      ? `Opportunity Scout failed (${agentResults.opportunities.error ?? "error"}); hackathon and internship matches could not be generated.`
      : internshipHackathonList.length === 0
        ? "No hackathon or internship entries were selected in this run. Open the Opportunities module to filter all verified and unverified catalog entries."
        : null;

  const hasVerifiedScholarship = competitionScholarshipList.some(
    (o) => o.category.toLowerCase() === "scholarship"
  );
  const sec13EmptyNotice =
    agentResults.opportunities.status === "failed"
      ? `Opportunity Scout failed (${agentResults.opportunities.error ?? "error"}); competition and scholarship listings could not be retrieved.`
      : competitionScholarshipList.length === 0
        ? "No competition, fellowship, or verified scholarship entries were selected in this run. Curated catalog entries never fabricate unverified scholarship cycles."
        : !hasVerifiedScholarship
          ? "Showing verified competitions and student toolkits matched by Opportunity Scout. Verified scholarship cycles are not currently confirmed in the curated catalog (sample templates remain segregated in the Opportunities module)."
          : null;

  // Derived data for Section 16 (Long-Term Milestones)
  const completedMilestoneSet = new Set(profile.discoveryOutputs.completedMilestoneTitles ?? []);
  const longTermMilestones = agentResults.roadmap.result?.longTerm.milestones ?? [];
  const detailedMilestones = longTermMilestones.map((m) => ({
    title: m.title,
    criteria: m.criteria,
    completed: completedMilestoneSet.has(m.title),
  }));

  // Build per-section metadata for Sections 1..16 first, then aggregate failures/fallbacks for Section 17
  const meta1 = buildSectionMeta({
    sectionNumber: 1,
    title: "Executive Career Summary",
    purpose: "Synthesizes target career alignment, readiness score, top takeaways, immediate actions, and execution provenance.",
    contributingAgents: [
      "profile-analyst",
      "career-strategist",
      "roadmap-architect",
      "skill-coach",
      "opportunity-scout",
      "identity-coach",
      "action-planner",
    ],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      `Profile v${profileVersion} (${stageLabel}, ${yearLabel}, ${weeklyHours} hrs/wk)`,
      `Authoritative target: ${targetTrack.title}`,
    ],
    dependencies: ["Sections 2, 4, 6, 8, 9, 15"],
    sources: ["Multi-Agent Consolidation Engine", "Deterministic Readiness Engine", ...Array.from(modelsUsedSet)],
    customNote: targetVsTopRecommendationConflict ?? undefined,
  });

  const meta2 = buildSectionMeta({
    sectionNumber: 2,
    title: "Student Profile Analysis",
    purpose: "Summarizes academic stage, study budget, interest clusters, working style, missing evidence, and confidence.",
    contributingAgents: ["profile-analyst"],
    includesDeterministicCalculation: false,
    upstreamInputs: [
      `Saved student identity (${profile.identity.degreeProgram} · ${profile.identity.branch} · ${yearLabel})`,
      "Self-reported interests & discovery traits",
    ],
    dependencies: ["Student profile intake (v" + profileVersion + ")"],
    sources: [
      agentResults.analyst.aiMeta?.modelUsed
        ? `Profile Analyst (${agentResults.analyst.aiMeta.modelUsed})`
        : "Profile Analyst (Fallback)",
    ],
  });

  const meta3 = buildSectionMeta({
    sectionNumber: 3,
    title: "Strengths and Development Areas",
    purpose: "Contrasts validated strengths and interest clusters against development gaps and baseline skill ratings.",
    contributingAgents: ["profile-analyst"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      `${profile.currentSkills.length} baseline skill ratings`,
      "Section 2: Profile Analyst synthesis",
    ],
    dependencies: ["Section 2: Student Profile Analysis"],
    sources: ["Profile Analyst output", "Self-rated currentSkills matrix"],
  });

  const meta4 = buildSectionMeta({
    sectionNumber: 4,
    title: "Ranked Career Recommendations",
    purpose: "Ranks 3–5 canonical career tracks from the CareerOS catalog based on upstream analyst insights and target pinning.",
    contributingAgents: ["career-strategist"],
    upstreamAgents: ["profile-analyst"],
    includesDeterministicCalculation: false,
    upstreamInputs: [
      "Section 2: Profile Analyst strengths, interests & working style",
      `Canonical catalog (${authTarget.isPinned ? `pinned: ${targetTrack.title}` : `active: ${targetTrack.title}`})`,
    ],
    dependencies: ["Section 2: Student Profile Analysis", "Canonical Career Catalog"],
    sources: [
      agentResults.strategist.aiMeta?.modelUsed
        ? `Career Strategist (${agentResults.strategist.aiMeta.modelUsed})`
        : "Career Strategist",
      "CAREER_CATALOG",
    ],
  });

  const meta5 = buildSectionMeta({
    sectionNumber: 5,
    title: "Career-Fit Explanations",
    purpose: "Explains trade-offs, challenges, qualifications, and any discrepancy between ranked matches and your active target.",
    contributingAgents: ["career-strategist"],
    upstreamAgents: ["profile-analyst"],
    includesDeterministicCalculation: true,
    upstreamInputs: ["Section 4 ranked tracks", "Catalog honestTradeOff metadata"],
    dependencies: ["Section 2: Student Profile Analysis", "Section 4: Ranked Career Recommendations"],
    sources: ["Career Strategist methodology & fit rationales", "CAREER_CATALOG trade-off specs"],
    customNote: targetVsTopRecommendationConflict ?? undefined,
  });

  const meta6 = buildSectionMeta({
    sectionNumber: 6,
    title: "Readiness Assessment & Transparent Score",
    purpose: "Computes an auditable 0–100 readiness score across 5 weighted categories with explicit missing-evidence checks.",
    contributingAgents: [],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      `Authoritative target: ${targetTrack.title}`,
      "Skill proficiencies, completed milestones, actions, and projects",
    ],
    dependencies: ["Deterministic Scoring Engine (computeCareerReadinessScore)"],
    sources: ["src/domain/careerIntelligence.ts (5 weighted dimensions)"],
  });

  const meta7 = buildSectionMeta({
    sectionNumber: 7,
    title: "Recommended Education and Career Pathways",
    purpose: "Maps stage-specific academic pathways, required credentials, official exams, and private vs government routes.",
    contributingAgents: ["career-strategist"],
    upstreamAgents: ["profile-analyst"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      `Career stage: ${stageLabel} (${yearLabel})`,
      `Target track: ${targetTrack.title}`,
      "Section 4 qualification & alternative career outputs",
    ],
    dependencies: ["Section 4: Ranked Career Recommendations", "Stage Pathway Guides"],
    sources: ["CAREER_CATALOG stageGuides & pathway specs", "Career Strategist alternatives"],
  });

  const meta8 = buildSectionMeta({
    sectionNumber: 8,
    title: "Short-, Medium- and Long-Term Roadmap",
    purpose: "Breaks the next 12 months into verifiable milestones and dependencies paced to your weekly study budget.",
    contributingAgents: ["roadmap-architect"],
    upstreamAgents: ["career-strategist"],
    includesDeterministicCalculation: false,
    upstreamInputs: [
      `Target career: ${targetTrack.title}`,
      `${weeklyHours} hrs/week study budget (${yearLabel})`,
      "Section 4: Career Strategist context",
    ],
    dependencies: ["Section 4: Ranked Career Recommendations"],
    sources: [
      agentResults.roadmap.aiMeta?.modelUsed
        ? `Roadmap Architect (${agentResults.roadmap.aiMeta.modelUsed})`
        : "Roadmap Architect",
    ],
  });

  const meta9 = buildSectionMeta({
    sectionNumber: 9,
    title: "Skill-Gap Analysis",
    purpose: "Audits current skill proficiencies against target requirements and identifies priority competencies to close next.",
    contributingAgents: ["skill-coach"],
    upstreamAgents: ["roadmap-architect"],
    includesDeterministicCalculation: false,
    upstreamInputs: [
      `Target track core skills (${targetTrack.title})`,
      "Section 8: Roadmap Architect milestones",
      "Self-rated currentSkills",
    ],
    dependencies: ["Section 8: Short-, Medium- and Long-Term Roadmap"],
    sources: [
      agentResults.skills.aiMeta?.modelUsed
        ? `Skill Coach (${agentResults.skills.aiMeta.modelUsed})`
        : "Skill Coach",
    ],
  });

  const meta10 = buildSectionMeta({
    sectionNumber: 10,
    title: "Learning Recommendations",
    purpose: "Pairs Skill Coach's sequenced study order with verified, official learning resources matched to your priority gaps.",
    contributingAgents: ["skill-coach"],
    upstreamAgents: ["roadmap-architect"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      "Section 9: Skill Coach learningSequence & prioritySkills",
      `${weeklyHours} hrs/week budget`,
    ],
    dependencies: ["Section 9: Skill-Gap Analysis", "Curated Learning Catalog"],
    sources: ["Skill Coach sequence", "CURATED_LEARNING_CATALOG (verified URLs)"],
  });

  const meta11 = buildSectionMeta({
    sectionNumber: 11,
    title: "Project and Portfolio Recommendations",
    purpose: "Combines Skill Coach build projects, Identity Coach portfolio positioning, and catalog starter deliverables.",
    contributingAgents: ["skill-coach", "identity-coach"],
    upstreamAgents: ["roadmap-architect", "career-strategist"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      "Section 9: Skill Coach recommendedProjects",
      "Section 14: Identity Coach portfolioRecommendations",
      `${yearLabel} target track starter deliverables`,
    ],
    dependencies: ["Section 8: Roadmap", "Section 9: Skill-Gap Analysis", "Section 14: Identity Guidance"],
    sources: ["Skill Coach", "Identity Coach", "CAREER_CATALOG"],
  });

  const meta12 = buildSectionMeta({
    sectionNumber: 12,
    title: "Internship and Hackathon Opportunity Section",
    purpose: "Presents curated internships and student hackathons with explicit verification status and official direct URLs.",
    contributingAgents: ["opportunity-scout"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      `Profile (${yearLabel}, target: ${targetTrack.title})`,
      "Verified & unverified opportunity catalog (never fabricated)",
    ],
    dependencies: ["OPPORTUNITIES_CATALOG integrity filter"],
    sources: ["Opportunity Scout", "src/data/opportunitiesCatalog.ts"],
  });

  const meta13 = buildSectionMeta({
    sectionNumber: 13,
    title: "Scholarship and Competition Recommendations",
    purpose: "Lists matched competitions, workshops, and verified scholarships, flagging unverified/unavailable scholarship cycles honestly.",
    contributingAgents: ["opportunity-scout"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      `Profile (${yearLabel}, target: ${targetTrack.title})`,
      "Curated competition & student toolkit records",
    ],
    dependencies: ["OPPORTUNITIES_CATALOG integrity filter"],
    sources: ["Opportunity Scout", "src/data/opportunitiesCatalog.ts"],
  });

  const meta14 = buildSectionMeta({
    sectionNumber: 14,
    title: "Professional Identity Guidance",
    purpose: "Delivers LinkedIn positioning, resume guidance, professional intro, and interview prep calibrated to your real baseline.",
    contributingAgents: ["identity-coach"],
    upstreamAgents: ["career-strategist"],
    includesDeterministicCalculation: false,
    upstreamInputs: [
      `Target career: ${targetTrack.title} (${yearLabel})`,
      "Section 4: Career Strategist context",
    ],
    dependencies: ["Section 4: Ranked Career Recommendations"],
    sources: [
      agentResults.identity.aiMeta?.modelUsed
        ? `Identity Coach (${agentResults.identity.aiMeta.modelUsed})`
        : "Identity Coach",
    ],
  });

  const meta15 = buildSectionMeta({
    sectionNumber: 15,
    title: "First-Week Action Plan",
    purpose: "Translates upstream insights into prioritized 7-day tasks and a 2–4 week cadence capped within weekly available hours.",
    contributingAgents: ["action-planner"],
    upstreamAgents: ["profile-analyst", "career-strategist", "roadmap-architect", "skill-coach"],
    includesDeterministicCalculation: false,
    upstreamInputs: [
      "Sections 2, 4, 8, 9 upstream agent outputs",
      `${weeklyHours} hrs/week budget & 12-month goal`,
    ],
    dependencies: ["Sections 2, 4, 8, 9"],
    sources: [
      agentResults.planner.aiMeta?.modelUsed
        ? `Action Planner (${agentResults.planner.aiMeta.modelUsed})`
        : "Action Planner",
    ],
  });

  const meta16 = buildSectionMeta({
    sectionNumber: 16,
    title: "Long-Term Milestones",
    purpose: "Aligns 6–12 month strategic checkpoints, verification criteria, monthly priorities, and your stated 12-month goal.",
    contributingAgents: ["roadmap-architect", "action-planner"],
    upstreamAgents: ["career-strategist", "skill-coach"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      "Section 8: Long-term roadmap milestones & dependencies",
      "Section 15: Action Planner monthly priorities",
      "Completed milestone tracking & 12-month goal",
    ],
    dependencies: ["Section 8: Roadmap", "Section 15: Action Plan"],
    sources: ["Roadmap Architect", "Action Planner", "Student 12-month goal"],
  });

  const sectionMetas1to16 = [
    meta1,
    meta2,
    meta3,
    meta4,
    meta5,
    meta6,
    meta7,
    meta8,
    meta9,
    meta10,
    meta11,
    meta12,
    meta13,
    meta14,
    meta15,
    meta16,
  ];

  // Aggregate affected sections by agent failure and fallback for Section 17
  const affectedSectionsByFailure = failedAgents.map((agentId) => ({
    agentId,
    reason: envelopeByAgent[agentId].error ?? "Agent execution failed.",
    affectedSectionNumbers: sectionMetas1to16
      .filter(
        (m) => m.failedContributors.includes(agentId) || m.upstreamDegradedAgents.includes(agentId)
      )
      .map((m) => m.sectionNumber),
  }));

  const affectedSectionsByFallback = fallbackAgents.map((agentId) => ({
    agentId,
    source: agentProvenance[agentId]?.source ?? "rule-based-fallback",
    affectedSectionNumbers: sectionMetas1to16
      .filter((m) => m.fallbackContributors.includes(agentId))
      .map((m) => m.sectionNumber),
  }));

  // Conflicts, trade-offs, assumptions, limitations, sources
  const unresolvedConflicts: string[] = [];
  if (targetVsTopRecommendationConflict) {
    unresolvedConflicts.push(targetVsTopRecommendationConflict);
  }
  if (weeklyHours < 8 && targetTrack.learningCurve === "steep") {
    unresolvedConflicts.push(
      `Study Budget vs. Learning Curve Conflict: "${targetTrack.title}" has a steep learning curve, while weekly availability is ${weeklyHours} hrs/week. Expect slower progression through stretch skills unless study time increases.`
    );
  }
  if (failedAgents.length > 0) {
    unresolvedConflicts.push(
      `Incomplete Pipeline Execution: ${failedAgents.join(
        ", "
      )} failed during orchestration; downstream sections ran with empty or pinned-target fallback context.`
    );
  }
  if (completionStatus === "partial-ai") {
    unresolvedConflicts.push(
      `Mixed AI / Fallback Execution: ${aiGeneratedCount}/7 agents used live AI while ${fallbackCount} used deterministic rule-based fallback.`
    );
  }

  const assumptions = [
    `All timelines and task hours assume you can consistently commit ~${weeklyHours} hours/week during your ${yearLabel} (${stageLabel}) schedule.`,
    "Baseline skill proficiencies are self-reported and have not been independently verified through timed technical assessments.",
    `Target career alignment assumes "${targetTrack.title}" remains your primary 12-month focus unless explicitly switched in Career Intelligence or Overview.`,
    "Opportunity listings rely on curated catalog verification records; live cohort dates and host eligibility can change externally.",
  ];

  const tradeOffs = [
    `${targetTrack.title}: ${targetTrack.honestTradeOff}`,
    ...(strategistTop && strategistTop.careerId !== authTarget.careerId && strategistTop.challenges[0]
      ? [`Top Exploratory Alternative (${strategistTop.title}): ${strategistTop.challenges[0]}`]
      : []),
    ...(readiness.missingEvidenceTotal.length > 0
      ? [`Current Readiness Bottlenecks: ${readiness.missingEvidenceTotal.slice(0, 3).join("; ")}`]
      : []),
  ];

  const limitations = [
    "Match scores represent probabilistic alignment across self-reported interests, subjects, and skills — not aptitude testing or employment guarantees.",
    "Opportunity deadlines, stipends, and open dates that are not officially verified remain marked 'Not confirmed' and require direct verification on official portals.",
    executionModeNote,
    ...(agentResults.analyst.result?.missingInformation?.length
      ? [`Profile Analyst Missing Evidence: ${agentResults.analyst.result.missingInformation.join("; ")}`]
      : []),
  ];

  const dataSources = [
    {
      category: "Student Profile Snapshot",
      detail: `Profile v${profileVersion} · ${profile.identity.degreeProgram} (${yearLabel}) · ${profile.currentSkills.length} skills · ${weeklyHours} hrs/wk`,
      verificationNote: "Authoritative saved local profile input",
    },
    {
      category: "AI Specialist Execution",
      detail:
        aiSummary.modelsUsed.length > 0
          ? `${aiGeneratedCount}/7 agents via ${aiSummary.providersUsed.join(", ")} (${aiSummary.modelsUsed.join(", ")})`
          : "0/7 live AI agents succeeded",
      verificationNote:
        completionStatus === "full-ai"
          ? "Live structured JSON responses validated against schemas"
          : "Deterministic fallback/failure annotations attached per agent",
    },
    {
      category: "Deterministic Intelligence Engine",
      detail: `computeCareerReadinessScore (${readiness.overallScore}/100 across 5 weighted categories)`,
      verificationNote: "Auditable client/server domain formula",
    },
    {
      category: "Curated Catalogs",
      detail: "CAREER_CATALOG, CURATED_LEARNING_CATALOG, OPPORTUNITIES_CATALOG",
      verificationNote: "Canonical IDs and HTTPS URLs validated; unverified listings flagged explicitly",
    },
  ];

  const meta17 = buildSectionMeta({
    sectionNumber: 17,
    title: "Important Assumptions and Limitations",
    purpose: "Discloses data sources, assumptions, career trade-offs, unresolved conflicts, and failure/fallback impact across all sections.",
    contributingAgents: ["profile-analyst", "career-strategist", "opportunity-scout"],
    includesDeterministicCalculation: true,
    upstreamInputs: [
      "Execution provenance across all 7 agents",
      "Readiness gaps, target conflict checks & catalog verification ledger",
    ],
    dependencies: ["Sections 1–16 orchestration audit"],
    sources: ["Orchestrator aiSummary", "Profile Analyst missingInformation", "Catalog verification policy"],
    customNote:
      failedAgents.length > 0
        ? `${failedAgents.length} specialist agent(s) failed; affected sections are explicitly listed inside this section.`
        : undefined,
  });

  const executiveSummaryText = `Comprehensive multi-agent intelligence assessment for ${
    profile.identity.fullName || "Student"
  } (${profile.identity.degreeProgram}, ${yearLabel}, Profile v${profileVersion}). Active target career: ${targetTrack.title}${
    authTarget.isPinned ? " (Pinned Target)" : ""
  }.${
    strategistTop && strategistTop.title !== targetTrack.title
      ? ` Top exploratory Strategist match: ${strategistTop.title} (${strategistTop.matchScore}%).`
      : ""
  } Readiness score for ${readiness.targetCareerTitle} stands at ${readiness.overallScore}/100. ${executionModeNote}`;

  return {
    assessmentId,
    profileId: profile.id,
    profileVersion,
    targetCareerId: authTarget.careerId,
    targetCareerTitle: targetTrack.title,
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
        content: executiveSummaryText,
        targetCareerId: authTarget.careerId,
        targetCareerTitle: targetTrack.title,
        isPinned: authTarget.isPinned,
        academicYearLabel: yearLabel,
        readinessScore: readiness.overallScore,
        keyHighlights,
        immediateNextActions,
        targetConflictNote: targetVsTopRecommendationConflict,
        meta: meta1,
      },
      2: {
        title: "Student Profile Analysis",
        data: agentResults.analyst.result,
        profileSnapshot: {
          fullName: profile.identity.fullName || "Student",
          careerStage: stageLabel,
          degreeProgram: profile.identity.degreeProgram,
          branch: profile.identity.branch,
          academicYearLabel: yearLabel,
          weeklyHoursAvailable: weeklyHours,
          profileVersion,
          targetCareerTitle: targetTrack.title,
        },
        meta: meta2,
      },
      3: {
        title: "Strengths and Development Areas",
        strengths: agentResults.analyst.result?.strengths ?? [],
        developmentAreas: agentResults.analyst.result?.developmentAreas ?? [],
        interestClusters: agentResults.analyst.result?.interestClusters ?? [],
        workingStylePreferences: agentResults.analyst.result?.workingStylePreferences ?? [],
        ratedSkillsSummary: {
          intermediate: ratedIntermediate,
          beginner: ratedBeginner,
          unratedCount,
        },
        missingInformation: agentResults.analyst.result?.missingInformation ?? [],
        meta: meta3,
      },
      4: {
        title: "Ranked Career Recommendations",
        recommendations: rankedCareers,
        methodologyNote:
          agentResults.strategist.result?.methodologyNote ??
          (agentResults.strategist.status === "failed"
            ? "Career Strategist failed; ranked career recommendations could not be generated."
            : "Evaluated against canonical multi-sector catalog."),
        activeTargetCareerId: authTarget.careerId,
        meta: meta4,
      },
      5: {
        title: "Career-Fit Explanations",
        explanations: rankedCareers.map((c) => `${c.title}: ${c.fitExplanation}`),
        detailedFits,
        methodologyNote: agentResults.strategist.result?.methodologyNote ?? "",
        targetVsTopRecommendationConflict,
        meta: meta5,
      },
      6: {
        title: "Readiness Assessment & Transparent Score",
        score: readiness.overallScore,
        rationale: readiness.summary,
        targetCareerTitle: readiness.targetCareerTitle,
        categories: readiness.categories,
        missingEvidence: readiness.missingEvidenceTotal,
        meta: meta6,
      },
      7: {
        title: "Recommended Education and Career Pathways",
        pathways: pathwaySummaryList,
        activeTrackPathway: {
          targetCareerTitle: targetTrack.title,
          pathwayType: targetTrack.pathwayType ?? "private",
          educationPathway,
          requiredQualifications,
          stageGuidance: stageGuide
            ? {
                stageName: stageGuide.stageName,
                recommendedPathway: stageGuide.recommendedPathway,
                keyEntranceExamsOrCredentials: stageGuide.keyEntranceExamsOrCredentials,
                immediateFocus: stageGuide.immediateFocus,
              }
            : null,
          privateOpportunities,
          governmentOpportunities,
          officialExams,
          alternativeCareers: targetTrack.alternativeCareers ?? [],
        },
        strategistAlternatives,
        meta: meta7,
      },
      8: {
        title: "Short-, Medium- and Long-Term Roadmap",
        roadmap: agentResults.roadmap.result,
        targetCareerTitle: targetTrack.title,
        weeklyHoursAvailable: weeklyHours,
        meta: meta8,
      },
      9: {
        title: "Skill-Gap Analysis",
        skillGaps: agentResults.skills.result,
        targetCareerTitle: targetTrack.title,
        meta: meta9,
      },
      10: {
        title: "Learning Recommendations",
        learningSequence: agentResults.skills.result?.learningSequence ?? [],
        prioritySkills: agentResults.skills.result?.prioritySkills ?? [],
        weeklyHoursBudget: weeklyHours,
        curatedResources,
        meta: meta10,
      },
      11: {
        title: "Project and Portfolio Recommendations",
        projects: combinedProjects,
        portfolioGuidance,
        catalogStarterProjects,
        academicYearLabel: yearLabel,
        meta: meta11,
      },
      12: {
        title: "Internship and Hackathon Opportunity Section",
        opportunities: internshipHackathonList,
        liveRetrievalStatus: oppRetrievalStatus,
        emptyNotice: sec12EmptyNotice,
        meta: meta12,
      },
      13: {
        title: "Scholarship and Competition Recommendations",
        scholarships: competitionScholarshipList,
        liveRetrievalStatus: oppRetrievalStatus,
        emptyNotice: sec13EmptyNotice,
        meta: meta13,
      },
      14: {
        title: "Professional Identity Guidance",
        identity: agentResults.identity.result,
        targetCareerTitle: targetTrack.title,
        meta: meta14,
      },
      15: {
        title: "First-Week Action Plan",
        actionPlan: agentResults.planner.result,
        weeklyHoursAvailable: weeklyHours,
        targetCareerTitle: targetTrack.title,
        meta: meta15,
      },
      16: {
        title: "Long-Term Milestones",
        milestones: longTermMilestones.map((m) => m.title),
        timeframe: agentResults.roadmap.result?.longTerm.timeframe ?? "Months 7 - 12",
        detailedMilestones,
        monthlyPriorities: agentResults.planner.result?.monthlyPriorities ?? [],
        twelveMonthGoal: profile.discoveryTraits.twelveMonthGoal || "Not specified",
        dependencies: agentResults.roadmap.result?.dependencies ?? [],
        meta: meta16,
      },
      17: {
        title: "Important Assumptions and Limitations",
        limitations,
        assumptions,
        tradeOffs,
        unresolvedConflicts,
        dataSources,
        affectedSectionsByFailure,
        affectedSectionsByFallback,
        meta: meta17,
      },
    },
  };
}
