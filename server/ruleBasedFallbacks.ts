import { ALL_CAREER_TRACKS, CAREER_CATALOG, CAREER_DOMAIN_LABELS, getCareerTrackById } from "../src/data/careerCatalog.ts";
import { findCatalogEntriesForContext } from "../src/domain/catalogValidation.ts";
import type {
  AiExecutionMetadata,
  CareerAgentResponse,
  CareerComparisonBreakdown,
  CareerComparisonResponse,
  CareerRoadmapResponse,
  LearningPlanModule,
  LearningPlanResponse,
  RoadmapPhase,
} from "../src/domain/aiTypes.ts";
import {
  CAREER_STAGE_LABELS,
  type CareerRecommendation,
  type CareerTrack,
  type SkillGapItem,
  type SkillGapReport,
  type SkillGapStatus,
  type SkillProficiency,
  type StudentProfile,
} from "../src/domain/types.ts";
import {
  formatAcademicYearLabel,
  formatAcademicYearPhrase,
  resolveAuthoritativeTargetCareerId,
} from "../src/domain/profileSync.ts";

function getSkillProficiencyMap(profile: StudentProfile): Map<string, SkillProficiency> {
  const map = new Map<string, SkillProficiency>();
  for (const s of profile.currentSkills) {
    map.set(s.skillId, s.proficiency);
  }
  return map;
}

export function scoreTrackDeterministically(track: CareerTrack, profile: StudentProfile): {
  score: number;
  reasons: string[];
} {
  let score = 50;
  const reasons: string[] = [];
  const skills = getSkillProficiencyMap(profile);

  const workStyle = profile.discoveryTraits.workStylePreference;
  if (workStyle === "deep-technical" && track.codingIntensity >= 4) {
    score += 12;
    reasons.push("Strong fit for your preference for deep technical systems and engineering logic.");
  } else if (workStyle === "user-facing-product" && track.designProductWeight >= 4) {
    score += 14;
    reasons.push("Matches your interest in user-facing product thinking and visual experience.");
  } else if (workStyle === "research-analytical" && track.mathDepth >= 4) {
    score += 13;
    reasons.push("Aligns with your preference for analytical modeling, data, and empirical discovery.");
  } else if (workStyle === "hybrid-builder" && track.codingIntensity >= 3 && track.designProductWeight >= 2) {
    score += 12;
    reasons.push("Fits your hybrid builder style combining code with tangible product outcomes.");
  }

  if (profile.identity.academicYear === "1st-year" && track.beginnerFriendly) {
    score += 5;
    reasons.push("Beginner-friendly ramp well suited for building early momentum.");
  }

  const subjects = [
    ...(profile.discoveryTraits.favoriteSubjects || []),
    ...(profile.stageData.class10?.favoriteSchoolSubjects || []),
    ...(profile.discoveryTraits.curiosityAreas || []),
  ].join(" ").toLowerCase();

  const disliked = [
    ...(profile.discoveryTraits.dislikedSubjects || []),
  ].join(" ").toLowerCase();

  const focus = (profile.discoveryTraits.problemFocus || []).join(" ").toLowerCase();
  const activities = [
    ...(profile.discoveryTraits.naturalActivities || []),
    ...(profile.discoveryTraits.hobbiesAndActivities || []),
  ].join(" ").toLowerCase();

  const strengths = (profile.discoveryTraits.selfStrengths || []).join(" ").toLowerCase();
  const priorities = (profile.discoveryTraits.careerPriorities || []).join(" ").toLowerCase();
  const environments = (profile.discoveryTraits.workingEnvironments || []).join(" ").toLowerCase();

  // Multi-Sector Matching Rules

  // 1. Healthcare & Life Sciences
  if (
    subjects.includes("biology") ||
    subjects.includes("life science") ||
    subjects.includes("medicine") ||
    subjects.includes("healthcare") ||
    subjects.includes("pharma") ||
    focus.includes("healthcare") ||
    activities.includes("helping patients") ||
    activities.includes("lab experiments") ||
    environments.includes("hospital") ||
    environments.includes("clinical")
  ) {
    if (track.domain === "healthcare-life-sciences" || track.sectorId === "healthcare-life-sciences") {
      score += 32;
      reasons.push("Directly reflects your affinity for biology, clinical medicine, and patient care.");
    }
  }

  // 2. Government & Civil Services
  if (
    subjects.includes("polity") ||
    subjects.includes("civics") ||
    subjects.includes("history") ||
    subjects.includes("social studies") ||
    subjects.includes("public admin") ||
    subjects.includes("upsc") ||
    focus.includes("governance") ||
    focus.includes("public service") ||
    focus.includes("civic") ||
    activities.includes("debating") ||
    activities.includes("community organizing") ||
    environments.includes("government") ||
    priorities.includes("social impact") ||
    priorities.includes("stability")
  ) {
    if (track.domain === "government-civil-services" || track.sectorId === "government-civil-services") {
      score += 32;
      reasons.push("Directly matches your passion for public service, governance, and institutional leadership.");
    }
  }

  // 3. Banking & Finance
  if (
    subjects.includes("economics") ||
    subjects.includes("commerce") ||
    subjects.includes("finance") ||
    subjects.includes("accounting") ||
    focus.includes("fintech") ||
    focus.includes("financial") ||
    activities.includes("investing") ||
    activities.includes("markets") ||
    priorities.includes("high income")
  ) {
    if (track.domain === "banking-finance" || track.sectorId === "banking-finance") {
      score += 30;
      reasons.push("Aligns strongly with your analytical aptitude in financial markets, valuation, and economics.");
    }
  }

  // 4. Engineering & Core Industries
  if (
    subjects.includes("mechanical") ||
    subjects.includes("electrical") ||
    subjects.includes("physics") ||
    subjects.includes("robotics") ||
    subjects.includes("circuits") ||
    focus.includes("clean energy") ||
    focus.includes("hardware") ||
    focus.includes("manufacturing") ||
    activities.includes("tinkering with hardware") ||
    activities.includes("building physical models")
  ) {
    if (track.domain === "engineering-core" || track.sectorId === "engineering-core" || track.domain === "systems-hardware") {
      score += 30;
      reasons.push("Fits your interest in physical engineering systems, robotics, and clean infrastructure.");
    }
  }

  // 5. Law & Legal Services
  if (
    subjects.includes("law") ||
    subjects.includes("legal") ||
    subjects.includes("constitution") ||
    subjects.includes("clat") ||
    strengths.includes("verbal reasoning") ||
    activities.includes("debating") ||
    activities.includes("legal research")
  ) {
    if (track.domain === "law-legal" || track.sectorId === "law-legal") {
      score += 32;
      reasons.push("Direct match for your strong verbal advocacy, constitutional inquiry, and legal research.");
    }
  }

  // 6. Defence & Public Safety
  if (
    subjects.includes("defence") ||
    subjects.includes("military") ||
    subjects.includes("nda") ||
    subjects.includes("cds") ||
    activities.includes("fitness") ||
    activities.includes("adventure") ||
    environments.includes("outdoors") ||
    priorities.includes("service to the nation")
  ) {
    if (track.domain === "defence-public-safety" || track.sectorId === "defence-public-safety") {
      score += 32;
      reasons.push("Aligns with your patriotic commitment, physical leadership, and strategic sovereign defense.");
    }
  }

  // 7. Design & Creative Industries
  if (
    subjects.includes("drawing") ||
    subjects.includes("visual arts") ||
    subjects.includes("design") ||
    subjects.includes("media") ||
    activities.includes("sketching") ||
    activities.includes("filmmaking") ||
    priorities.includes("creativity")
  ) {
    if (track.domain === "design-media-creative" || track.sectorId === "design-media-creative" || track.domain === "product-design") {
      score += 28;
      reasons.push("Directly rewards your visual aesthetics, creative storytelling, and design sensibility.");
    }
  }

  // 8. Social Sciences & Public Policy
  if (
    subjects.includes("sociology") ||
    subjects.includes("political science") ||
    subjects.includes("public policy") ||
    subjects.includes("development economics") ||
    focus.includes("policy") ||
    focus.includes("social impact")
  ) {
    if (track.domain === "social-sciences-policy" || track.sectorId === "social-sciences-policy") {
      score += 30;
      reasons.push("Direct match for your focus on socio-economic policy research and empirical reform.");
    }
  }

  // 9. Education & Academic Research
  if (
    subjects.includes("research") ||
    subjects.includes("academic") ||
    subjects.includes("teaching") ||
    activities.includes("writing papers") ||
    activities.includes("mentoring") ||
    environments.includes("academic") ||
    environments.includes("lab")
  ) {
    if (track.domain === "education-research" || track.sectorId === "education-research") {
      score += 30;
      reasons.push("Fits your dedication to scholarly research, teaching, and foundational scientific inquiry.");
    }
  }

  // 10. Startups & Entrepreneurship
  if (
    subjects.includes("entrepreneurship") ||
    subjects.includes("business") ||
    activities.includes("building startups") ||
    strengths.includes("hustle") ||
    priorities.includes("autonomy")
  ) {
    if (track.domain === "entrepreneurship-startups" || track.sectorId === "entrepreneurship-startups") {
      score += 30;
      reasons.push("Matches your entrepreneurial appetite for high ownership, rapid iteration, and business creation.");
    }
  }

  // 11. Management & Strategy
  if (
    subjects.includes("management") ||
    subjects.includes("business strategy") ||
    activities.includes("case studies") ||
    strengths.includes("leadership") ||
    strengths.includes("strategic thinking")
  ) {
    if (track.domain === "management-business" || track.sectorId === "management-business") {
      score += 28;
      reasons.push("Strong alignment with executive problem-solving, structured frameworks, and strategic advisory.");
    }
  }

  // 12. IT & Technology
  if (
    subjects.includes("computer science") ||
    subjects.includes("programming") ||
    subjects.includes("coding") ||
    focus.includes("ai") ||
    focus.includes("web") ||
    focus.includes("cloud") ||
    focus.includes("security") ||
    activities.includes("coding") ||
    activities.includes("building apps")
  ) {
    if (
      track.domain === "software-engineering" ||
      track.domain === "ai-data" ||
      track.domain === "cloud-security" ||
      track.domain === "it-technology"
    ) {
      score += 26;
      reasons.push("Directly connects to your software development and computing interests.");
    }
  }

  // Negative Disliked Subjects Handling
  if (
    (disliked.includes("coding") || disliked.includes("programming")) &&
    track.codingIntensity >= 3
  ) {
    score -= 30;
  }
  if (
    (disliked.includes("math") || disliked.includes("theory")) &&
    track.mathDepth >= 4
  ) {
    score -= 20;
  }
  if (
    (disliked.includes("biology") || disliked.includes("medical")) &&
    (track.domain === "healthcare-life-sciences" || track.sectorId === "healthcare-life-sciences")
  ) {
    score -= 30;
  }
  if (
    (disliked.includes("government") || disliked.includes("civil services")) &&
    (track.domain === "government-civil-services" || track.sectorId === "government-civil-services")
  ) {
    score -= 30;
  }

  // Reward starter skill familiarity
  let matchedSkills = 0;
  for (const req of track.coreSkills) {
    const level = skills.get(req.skillId);
    if (level === "intermediate") {
      score += 5;
      matchedSkills += 1;
    } else if (level === "beginner") {
      score += 2;
      matchedSkills += 1;
    }
  }
  if (matchedSkills > 0) {
    reasons.push(
      `You already have starting familiarity in ${matchedSkills} relevant baseline skill${matchedSkills === 1 ? "" : "s"}.`
    );
  }

  if (reasons.length === 0) {
    reasons.push(track.whyStudentsLikeIt);
  }

  return {
    score: Math.max(35, Math.min(96, Math.round(score))),
    reasons: reasons.slice(0, 4),
  };
}

export function buildRuleBasedRecommendations(
  profile: StudentProfile,
  generatedAt: string,
  fallbackReason: string
): { methodologyNote: string; recommendations: CareerRecommendation[] } {
  const scored = ALL_CAREER_TRACKS.map((track) => {
    const { score, reasons } = scoreTrackDeterministically(track, profile);
    return { track, score, reasons };
  }).sort((a, b) => b.score - a.score);

  const stageLabel =
    profile.careerStage === "undergraduate"
      ? `${formatAcademicYearLabel(profile.identity.academicYear)} ${profile.identity.degreeProgram || "Undergraduate"}`
      : profile.careerStage
        ? CAREER_STAGE_LABELS[profile.careerStage]
        : formatAcademicYearLabel(profile.identity.academicYear);
  const ugFocusPrefix =
    profile.careerStage === "undergraduate"
      ? `${formatAcademicYearLabel(profile.identity.academicYear)} Focus (${profile.identity.weeklyHoursAvailable} hrs/wk)`
      : `${stageLabel} Focus (${profile.identity.weeklyHoursAvailable} hrs/wk)`;
  const isAdvancedUg =
    profile.careerStage === "undergraduate" && profile.identity.academicYear !== "1st-year";

  const topTracks = scored.slice(0, 4);
  const recommendations: CareerRecommendation[] = topTracks.map(({ track, score, reasons }) => ({
    careerId: track.id,
    matchScore: score,
    scoreLimitationNote:
      "Interest-affinity indicator based on your selections; not a standardized aptitude score.",
    fitSummary: `${track.tagline} Evaluated for your ${stageLabel} profile (${profile.identity.weeklyHoursAvailable} hrs/wk).`,
    whyItFits: reasons,
    watchOuts: [track.honestTradeOff, ...(track.potentialChallenges || [])],
    firstYearFocus: `${ugFocusPrefix}: ${
      track.firstYearProjects[0] || `Build ${track.coreSkills[0]?.name ?? "core fundamentals"}`
    }${
      isAdvancedUg
        ? ` — align with ${formatAcademicYearPhrase(profile.identity.academicYear)} coursework, hackathons, and internship readiness.`
        : "."
    }`,
    generatedAt,
    sector: track.sector || CAREER_DOMAIN_LABELS[track.domain] || track.domain,
    sectorId: track.sectorId,
    pathwayType: track.pathwayType || "both",
    whyMatchesInterests: reasons.join(". "),
    relevantFavoriteSubjects: track.coreSkills.map((s) => s.name),
    requiredQualifications: track.requiredQualifications || ["Bachelor's degree or equivalent in a relevant discipline"],
    importantSkills: track.coreSkills.map((s) => s.name),
    educationPathway: track.educationPathway || ["Relevant Degree", "Internships & Projects"],
    governmentOpportunities: track.governmentOpportunities || [],
    privateOpportunities: track.privateOpportunities || [],
    potentialChallenges: track.potentialChallenges || [track.honestTradeOff],
    alternativeCareers: track.alternativeCareers || [],
    suggestedNextSteps: track.firstYearProjects.slice(0, 2),
  }));

  return {
    methodologyNote: `Rule-based multi-sector matching active for your ${stageLabel} profile (${fallbackReason}). Scores reflect deterministic alignment against your stated subjects, work style, problem focus, and starter skill levels across 12 sectors.`,
    recommendations,
  };
}

export function buildRuleBasedComparison(
  profile: StudentProfile,
  careerIds: string[],
  generatedAt: string,
  fallbackMeta: AiExecutionMetadata
): CareerComparisonResponse {
  const tracks = careerIds
    .map((id) => getCareerTrackById(id))
    .filter((t): t is CareerTrack => Boolean(t));

  const ranked = tracks
    .map((track) => ({ track, ...scoreTrackDeterministically(track, profile) }))
    .sort((a, b) => b.score - a.score);

  const bestTrack = ranked[0]?.track ?? tracks[0];
  const breakdowns: CareerComparisonBreakdown[] = tracks.map((track) => ({
    careerId: track.id,
    fitHeadline: `${CAREER_DOMAIN_LABELS[track.domain]} · ${track.learningCurve} learning curve`,
    keyAdvantage: track.whyStudentsLikeIt,
    keyChallenge: track.honestTradeOff,
    recommendedFirstExperiment:
      track.firstYearProjects[0] ?? `Build a starter ${track.title} mini-project.`,
  }));

  const resources = findCatalogEntriesForContext({
    careerIds,
    kind: "learning-resource",
    maxItems: 4,
  });

  return {
    careerIds,
    bestStartingFitCareerId: bestTrack.id,
    comparisonSummary: `Based on deterministic profile scoring (${profile.identity.weeklyHoursAvailable} hrs/week, ${profile.discoveryTraits.workStylePreference}), ${bestTrack.title} currently stands out as the most accessible starting fit among your ${tracks.length} shortlisted paths.`,
    tradeOffHighlights: tracks.map(
      (t) =>
        `${t.title}: coding ${t.codingIntensity}/5, math ${t.mathDepth}/5, internships ${t.internshipAccessibility}.`
    ),
    careerBreakdowns: breakdowns,
    decisionNextStep: `Spend 2 weeks completing a small starter experiment in ${bestTrack.title} (${bestTrack.firstYearProjects[0]}) and inspect its Skill Gaps tab before committing.`,
    resourceIds: resources.map((r) => r.id),
    resolvedResources: resources,
    noVerifiedMatch: resources.length === 0,
    noMatchNotice:
      resources.length === 0
        ? "No curated catalog resource matched this comparison selection yet."
        : undefined,
    generatedAt,
    aiMeta: fallbackMeta,
  };
}

export function buildRuleBasedSkillGaps(
  profile: StudentProfile,
  careerId: string,
  generatedAt: string
): SkillGapReport {
  const track = getCareerTrackById(careerId) ?? CAREER_CATALOG[0];
  const skills = getSkillProficiencyMap(profile);

  const items: SkillGapItem[] = track.coreSkills.map((req) => {
    const currentLevel: SkillProficiency = skills.get(req.skillId) ?? "none";
    let status: SkillGapStatus;
    if (currentLevel === "intermediate") {
      status = "foundation-met";
    } else if (req.priority === "stretch") {
      status = "long-term-stretch";
    } else {
      status = "priority-next";
    }

    return {
      skillId: req.skillId,
      skillName: req.name,
      category: req.category,
      status,
      currentLevel,
      targetLevel:
        req.priority === "foundation"
          ? "Comfortable basics"
          : req.priority === "core"
            ? "Project-ready intermediate"
            : "Applied advanced exploration",
      rationale: `${req.name} is a ${req.priority} prerequisite for ${track.title}.`,
      firstStepIdea:
        currentLevel === "intermediate"
          ? `Apply ${req.name} directly in a small project: ${track.firstYearProjects[0]}.`
          : `Dedicate 3–4 hours this week to structured fundamentals in ${req.name}.`,
    };
  });

  const skillTags = track.coreSkills.map((s) => s.skillId);
  const resources = findCatalogEntriesForContext({
    careerIds: [track.id],
    skillTags,
    maxItems: 5,
  });

  const priorityCount = items.filter((i) => i.status === "priority-next").length;

  return {
    careerId: track.id,
    readinessSummary: `Deterministic baseline check for ${track.title} (${formatAcademicYearLabel(
      profile.identity.academicYear
    )} profile): ${priorityCount} priority prerequisite${priorityCount === 1 ? "" : "s"} identified for your ${profile.identity.weeklyHoursAvailable} hrs/week study budget.`,
    items,
    explorationAreas: track.entryRoles.slice(0, 3),
    recommendedResourceIds: resources.map((r) => r.id),
    resolvedResources: resources,
    noVerifiedMatch: resources.length === 0,
    noMatchNotice:
      resources.length === 0
        ? "No curated catalog resource matched this track's skill gaps yet."
        : undefined,
    generatedAt,
  };
}

export function buildRuleBasedRoadmap(
  profile: StudentProfile,
  careerId: string,
  generatedAt: string,
  fallbackMeta: AiExecutionMetadata
): CareerRoadmapResponse {
  const track = getCareerTrackById(careerId) ?? CAREER_CATALOG[0];
  const hrs = profile.identity.weeklyHoursAvailable;

  const foundationSkills = track.coreSkills
    .filter((s) => s.priority === "foundation")
    .map((s) => s.name);
  const coreSkills = track.coreSkills
    .filter((s) => s.priority === "core")
    .map((s) => s.name);
  const stretchSkills = track.coreSkills
    .filter((s) => s.priority === "stretch")
    .map((s) => s.name);

  const phase1Resources = findCatalogEntriesForContext({
    careerIds: [track.id],
    skillTags: track.coreSkills.filter((s) => s.priority === "foundation").map((s) => s.skillId),
    kind: "learning-resource",
    maxItems: 3,
  });
  const phase2Resources = findCatalogEntriesForContext({
    careerIds: [track.id],
    skillTags: track.coreSkills.filter((s) => s.priority === "core").map((s) => s.skillId),
    kind: "learning-resource",
    maxItems: 3,
  });
  const phase3Resources = findCatalogEntriesForContext({
    careerIds: [track.id],
    skillTags: track.coreSkills.map((s) => s.skillId),
    kind: "learning-resource",
    maxItems: 3,
  });
  const opportunities = findCatalogEntriesForContext({
    careerIds: [track.id],
    kind: "opportunity",
    maxItems: 3,
  });

  const phases: RoadmapPhase[] = [
    {
      phaseNumber: 1,
      title: "Phase 1: Core Foundations",
      durationLabel: hrs >= 12 ? "Weeks 1–4" : "Weeks 1–6",
      focusSkills: foundationSkills.length > 0 ? foundationSkills : [track.coreSkills[0]?.name ?? "Core Basics"],
      milestones: [
        `Complete introductory documentation and small drills at ~${hrs} hrs/week.`,
        "Set up Git version control and document weekly notes in a public repo.",
      ],
      deliverable: "2–3 small foundational exercises committed to GitHub.",
      resourceIds: phase1Resources.map((r) => r.id),
      resolvedResources: phase1Resources,
      noVerifiedMatch: phase1Resources.length === 0,
    },
    {
      phaseNumber: 2,
      title: "Phase 2: Guided Project Building",
      durationLabel: hrs >= 12 ? "Weeks 5–10" : "Weeks 7–14",
      focusSkills: coreSkills.length > 0 ? coreSkills : ["Applied Core Stack"],
      milestones: [
        "Build and ship your first end-to-end starter project.",
        "Test edge cases and write a clear README explaining architecture decisions.",
      ],
      deliverable: track.firstYearProjects[0] ?? `Working starter ${track.title} project.`,
      resourceIds: phase2Resources.map((r) => r.id),
      resolvedResources: phase2Resources,
      noVerifiedMatch: phase2Resources.length === 0,
    },
    {
      phaseNumber: 3,
      title: "Phase 3: Portfolio Polish & Opportunities",
      durationLabel: "Months 4–6",
      focusSkills: stretchSkills.length > 0 ? stretchSkills : ["Testing & Stretch Depth"],
      milestones: [
        "Participate in a student hackathon, open-source sprint, or challenge.",
        `Tailor project showcase toward ${track.entryRoles[0] ?? "entry-level roles"}.`,
      ],
      deliverable: track.firstYearProjects[1] ?? "Second portfolio project + live demo.",
      resourceIds: phase3Resources.map((r) => r.id),
      resolvedResources: phase3Resources,
      noVerifiedMatch: phase3Resources.length === 0,
    },
  ];

  const noVerifiedMatch =
    phases.every((p) => p.resolvedResources.length === 0) && opportunities.length === 0;

  const yearLabel = formatAcademicYearLabel(profile.identity.academicYear);

  return {
    careerId: track.id,
    horizonLabel: `6-Month ${yearLabel} Roadmap (${hrs} hrs/wk)`,
    overview: `Deterministic 3-phase progression into ${track.title}, calibrated for ${profile.identity.fullName} (${yearLabel} · ${profile.identity.degreeProgram} · ${profile.identity.branch}).`,
    phases,
    opportunityIds: opportunities.map((o) => o.id),
    resolvedOpportunities: opportunities,
    noVerifiedMatch,
    noMatchNotice: noVerifiedMatch
      ? "No curated resources or opportunities matched this roadmap."
      : undefined,
    generatedAt,
    aiMeta: fallbackMeta,
  };
}

export function buildRuleBasedLearningPlan(
  profile: StudentProfile,
  careerId: string,
  focusSkillIds: string[],
  generatedAt: string,
  fallbackMeta: AiExecutionMetadata
): LearningPlanResponse {
  const track = getCareerTrackById(careerId) ?? CAREER_CATALOG[0];
  const hrs = profile.identity.weeklyHoursAvailable;
  const skills = getSkillProficiencyMap(profile);

  const selectedSkills =
    focusSkillIds.length > 0
      ? track.coreSkills.filter((s) => focusSkillIds.includes(s.skillId))
      : track.coreSkills.filter((s) => skills.get(s.skillId) !== "intermediate").slice(0, 4);

  const targetList = selectedSkills.length >= 2 ? selectedSkills : track.coreSkills.slice(0, 3);

  const modules: LearningPlanModule[] = targetList.map((skill, idx) => {
    const res = findCatalogEntriesForContext({
      careerIds: [track.id],
      skillTags: [skill.skillId],
      kind: "learning-resource",
      maxItems: 2,
    });

    return {
      moduleNumber: idx + 1,
      title: `Module ${idx + 1}: ${skill.name}`,
      targetSkill: skill.name,
      estimatedHours: Math.max(4, Math.min(24, hrs)),
      activities: [
        `Read official introductory guide and work through hands-on examples for ${skill.name}.`,
        `Build a small focused exercise applying ${skill.name} toward ${track.title}.`,
      ],
      checkpoint: `Explain core concepts of ${skill.name} and commit one working sample to GitHub.`,
      resourceIds: res.map((r) => r.id),
      resolvedResources: res,
      noVerifiedMatch: res.length === 0,
    };
  });

  const noVerifiedMatch = modules.every((m) => m.resolvedResources.length === 0);

  return {
    careerId: track.id,
    weeklyHoursBudget: hrs,
    planSummary: `Deterministic ${modules.length}-module learning plan for ${track.title} (${formatAcademicYearLabel(
      profile.identity.academicYear
    )}) paced at ${hrs} hrs/week.`,
    modules,
    noVerifiedMatch,
    noMatchNotice: noVerifiedMatch
      ? "No curated catalog learning resources matched the modules in this plan."
      : undefined,
    generatedAt,
    aiMeta: fallbackMeta,
  };
}

export function buildRuleBasedCareerAgentResponse(
  profile: StudentProfile,
  message: string,
  generatedAt: string,
  fallbackMeta: AiExecutionMetadata
): CareerAgentResponse {
  const targetId = resolveAuthoritativeTargetCareerId(profile);
  const track = getCareerTrackById(targetId) ?? CAREER_CATALOG[0];

  const lowerMsg = message.toLowerCase();
  const inferredSkillTags = track.coreSkills.map((s) => s.skillId);

  const resources = findCatalogEntriesForContext({
    careerIds: [track.id, ...profile.careerState.shortlistedCareerIds],
    skillTags: inferredSkillTags,
    kind: "learning-resource",
    maxItems: 3,
  });

  const opportunities = findCatalogEntriesForContext({
    careerIds: [track.id, ...profile.careerState.shortlistedCareerIds],
    kind: "opportunity",
    maxItems: 2,
  });

  let directAnswer: string;
  if (lowerMsg.includes("internship") || lowerMsg.includes("hackathon") || lowerMsg.includes("opportunit")) {
    directAnswer = `For ${track.title} (internship accessibility: ${track.internshipAccessibility}), focus on shipping 1–2 tangible projects like "${track.firstYearProjects[0]}" and joining student hackathons or open-source starter programs listed below.`;
  } else if (lowerMsg.includes("project") || lowerMsg.includes("build") || lowerMsg.includes("portfolio")) {
    directAnswer = `To build momentum in ${track.title} within ${profile.identity.weeklyHoursAvailable} hrs/week, start with "${track.firstYearProjects[0]}" and use Git/GitHub from day one so your work is demo-ready.`;
  } else {
    directAnswer = `Based on your ${formatAcademicYearLabel(profile.identity.academicYear)} ${profile.identity.branch} profile and focus on ${track.title}, prioritize ${track.coreSkills.slice(0, 2).map((s) => s.name).join(" and ")} while pacing yourself at ${profile.identity.weeklyHoursAvailable} hrs/week.`;
  }

  const noVerifiedMatch = resources.length === 0 && opportunities.length === 0;

  return {
    replySummary: `Rule-based guidance for ${track.title}`,
    directAnswer,
    actionSteps: [
      `Focus this week on ${track.coreSkills[0]?.name ?? "core fundamentals"} (~${Math.max(2, Math.round(profile.identity.weeklyHoursAvailable / 2))} hrs).`,
      `Scope a small build around: ${track.firstYearProjects[0]}.`,
      opportunities.length > 0
        ? `Bookmark ${opportunities[0].title} for practical hands-on experience.`
        : "Review the Explore Catalog to compare adjacent career tracks.",
    ],
    referencedCareerIds: [track.id],
    resourceIds: resources.map((r) => r.id),
    resolvedResources: resources,
    opportunityIds: opportunities.map((o) => o.id),
    resolvedOpportunities: opportunities,
    noVerifiedMatch,
    noMatchNotice: noVerifiedMatch
      ? "No curated catalog resource matched this question."
      : undefined,
    groundingNote:
      "Generated via CareerOS deterministic rule-based advisor fallback because Gemini AI was unavailable. Recommendations use your saved profile and curated catalog only.",
    generatedAt,
    aiMeta: fallbackMeta,
  };
}
