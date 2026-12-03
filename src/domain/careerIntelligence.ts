import { getCareerTrackById, CAREER_CATALOG } from "../data/careerCatalog.ts";
import { CURATED_LEARNING_CATALOG, type CuratedCatalogEntry } from "../data/learningCatalog.ts";
import { resolveCatalogResourcesByIds } from "./catalogValidation.ts";
import type {
  CareerStage,
  CareerTrack,
  SkillProficiency,
  StudentProfile,
  StudentSkillEntry,
} from "./types.ts";

export interface GraphNode {
  id: string;
  label: string;
  type: "career" | "skill" | "milestone" | "resource" | "project" | "stream" | "exam";
  status: "completed" | "in-progress" | "pending" | "target";
  metadata?: string;
  subLabel?: string;
}

export interface GraphLink {
  source: string;
  target: string;
  label?: string;
}

export interface CareerGraphData {
  careerId: string;
  careerTitle: string;
  careerStage: CareerStage;
  nodes: GraphNode[];
  links: GraphLink[];
}

export interface ReadinessCategoryScore {
  key: string;
  title: string;
  score: number; // 0-100
  weight: number; // e.g. 0.30
  weightedScore: number;
  maxScore: number;
  statusText: string;
  missingEvidence: string[];
}

export interface CareerReadinessReport {
  overallScore: number; // 0-100
  targetCareerId: string;
  targetCareerTitle: string;
  careerStage: CareerStage;
  categories: ReadinessCategoryScore[];
  summary: string;
  missingEvidenceTotal: string[];
}

export interface NextBestActionItem {
  id: string;
  title: string;
  reason: string;
  estimatedHours: number;
  priority: "high" | "medium" | "low";
  category: "skill" | "milestone" | "project" | "profile" | "exam" | "stream";
  relatedSkillId?: string;
  relatedId?: string;
  completed: boolean;
  completionCriteria: string;
}

/**
 * Builds the Connected Career Graph linking target career, stage-specific prerequisites,
 * required skills, learning resources, and milestones.
 */
export function buildConnectedCareerGraph(profile: StudentProfile): CareerGraphData {
  const stage = profile.careerStage || "undergraduate";
  const targetCareerId =
    profile.careerState.targetCareerId ??
    profile.careerState.shortlistedCareerIds[0] ??
    profile.discoveryOutputs.recommendations[0]?.careerId ??
    CAREER_CATALOG[0].id;

  const career = getCareerTrackById(targetCareerId) ?? CAREER_CATALOG[0];
  const skillMap = new Map<string, SkillProficiency>(
    profile.currentSkills.map((s) => [s.skillId, s.proficiency])
  );

  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];

  // Center node: Target Career
  nodes.push({
    id: `career-${career.id}`,
    label: career.title,
    type: "career",
    status: "target",
    metadata: `${career.domain} · Stage: ${stage}`,
    subLabel: career.tagline,
  });

  // Stage-specific graph nodes:
  if (stage === "class-10") {
    const stream = profile.stageData.class10?.preferredStream || "MPC";
    nodes.push({
      id: "stream-pref",
      label: `Preferred Stream: ${stream}`,
      type: "stream",
      status: "in-progress",
      metadata: "10+2 Intermediate / Diploma Target",
      subLabel: "Foundational Pathway",
    });
    links.push({
      source: `career-${career.id}`,
      target: "stream-pref",
      label: "Entry Pathway",
    });

    const subjects = profile.stageData.class10?.favoriteSchoolSubjects || ["Mathematics", "Science"];
    subjects.slice(0, 3).forEach((sub, i) => {
      const subId = `school-sub-${i}`;
      nodes.push({
        id: subId,
        label: sub,
        type: "skill",
        status: "completed",
        metadata: "Class 10 Core Subject",
        subLabel: "Academic Strength",
      });
      links.push({
        source: "stream-pref",
        target: subId,
        label: "Builds On",
      });
    });
  } else if (stage === "class-12") {
    const exams = profile.stageData.class12?.entranceExamInterests || ["JEE Main", "EAPCET"];
    exams.slice(0, 2).forEach((ex, i) => {
      const exId = `exam-${i}`;
      nodes.push({
        id: exId,
        label: ex,
        type: "exam",
        status: "in-progress",
        metadata: "Entrance Target",
        subLabel: "Admissions Gateway",
      });
      links.push({
        source: `career-${career.id}`,
        target: exId,
        label: "Required Gateway",
      });
    });
  }

  // Required Core Skills
  career.coreSkills.forEach((req) => {
    const prof = skillMap.get(req.skillId) ?? "none";
    const status = prof === "intermediate" ? "completed" : prof === "beginner" ? "in-progress" : "pending";
    const skillNodeId = `skill-${req.skillId}`;
    nodes.push({
      id: skillNodeId,
      label: req.name,
      type: "skill",
      status,
      metadata: `Level: ${prof.toUpperCase()} (${req.priority})`,
      subLabel: `Category: ${req.category}`,
    });
    links.push({
      source: `career-${career.id}`,
      target: skillNodeId,
      label: `Required (${req.priority})`,
    });
  });

  // Roadmap Milestones
  const roadmapsObj = profile.discoveryOutputs.roadmaps;
  const roadmapReport = roadmapsObj ? roadmapsObj[career.id] : undefined;
  const milestones = roadmapReport?.phases.flatMap((p) => p.milestones) ?? [
    `Complete core prerequisite modules for ${career.title}`,
    `Build your first 2 starter projects`,
    `Publish code to GitHub & build README portfolio`,
  ];

  milestones.slice(0, 4).forEach((ms, idx) => {
    const msId = `milestone-${career.id}-${idx}`;
    const completedSet = new Set(profile.discoveryOutputs.completedMilestoneTitles ?? []);
    const isCompleted = completedSet.has(ms);
    nodes.push({
      id: msId,
      label: ms,
      type: "milestone",
      status: isCompleted ? "completed" : "pending",
      metadata: `Milestone #${idx + 1}`,
      subLabel: `Roadmap phase objective`,
    });
    links.push({
      source: `career-${career.id}`,
      target: msId,
      label: "Roadmap Step",
    });
  });

  // Practical Projects
  career.firstYearProjects.forEach((proj, idx) => {
    const projId = `project-${career.id}-${idx}`;
    const completedProjects = new Set(profile.discoveryOutputs.completedProjectTitles ?? []);
    const isCompleted = completedProjects.has(proj);
    nodes.push({
      id: projId,
      label: proj,
      type: "project",
      status: isCompleted ? "completed" : "pending",
      metadata: `Practical Project #${idx + 1}`,
      subLabel: `Portfolio Deliverable`,
    });
    links.push({
      source: `career-${career.id}`,
      target: projId,
      label: "Portfolio Target",
    });
  });

  return {
    careerId: career.id,
    careerTitle: career.title,
    careerStage: stage,
    nodes,
    links,
  };
}

/**
 * Computes a transparent 0-100 Career Readiness Score adapted to the user's specific stage.
 */
export function computeCareerReadinessScore(profile: StudentProfile): CareerReadinessReport {
  const stage = profile.careerStage || "undergraduate";
  const targetCareerId =
    profile.careerState.targetCareerId ??
    profile.careerState.shortlistedCareerIds[0] ??
    profile.discoveryOutputs.recommendations[0]?.careerId ??
    CAREER_CATALOG[0].id;

  const career = getCareerTrackById(targetCareerId) ?? CAREER_CATALOG[0];
  const skillMap = new Map<string, SkillProficiency>(
    profile.currentSkills.map((s) => [s.skillId, s.proficiency])
  );

  let categories: ReadinessCategoryScore[] = [];

  if (stage === "class-10") {
    // Stage 1: Class 10 (Stream choice, school subjects, exploratory interest)
    const c10 = profile.stageData.class10;
    const subjects = c10?.favoriteSchoolSubjects ?? profile.discoveryTraits.favoriteSubjects;
    const subjectScore = Math.min(subjects.length * 35, 100);
    const streamChosen = c10?.preferredStream && c10.preferredStream !== "Undecided";
    const streamScore = streamChosen ? 90 : 30;
    const exploredCount = profile.careerState.exploredCareerIds.length + (profile.careerState.targetCareerId ? 1 : 0);
    const exploreScore = Math.min(exploredCount * 40, 100);
    const actScore = Math.min(profile.discoveryTraits.naturalActivities.length * 35, 100);
    const hours = profile.identity.weeklyHoursAvailable;
    const planScore = hours >= 5 && profile.discoveryTraits.twelveMonthGoal ? 85 : 45;

    const weights = { subject: 0.30, stream: 0.25, explore: 0.20, act: 0.15, plan: 0.10 };
    categories = [
      {
        key: "school-subjects",
        title: "Subject Strengths & Clarity",
        score: subjectScore,
        weight: weights.subject,
        weightedScore: Math.round(subjectScore * weights.subject),
        maxScore: Math.round(100 * weights.subject),
        statusText: subjectScore >= 70 ? "Clear subject preferences" : "Needs broader subject exploration",
        missingEvidence: subjects.length === 0 ? ["No favourite school subjects identified"] : [],
      },
      {
        key: "stream-choice",
        title: "10+2 Stream Alignment",
        score: streamScore,
        weight: weights.stream,
        weightedScore: Math.round(streamScore * weights.stream),
        maxScore: Math.round(100 * weights.stream),
        statusText: streamChosen ? `Selected: ${c10?.preferredStream}` : "Stream undecided",
        missingEvidence: !streamChosen ? ["10+2 stream (MPC, BiPC, MEC, CEC, Diploma) not selected"] : [],
      },
      {
        key: "career-exploration",
        title: "Career Track Exploration",
        score: exploreScore,
        weight: weights.explore,
        weightedScore: Math.round(exploreScore * weights.explore),
        maxScore: Math.round(100 * weights.explore),
        statusText: exploreScore >= 70 ? "Explored multiple tracks" : "Initial exploration phase",
        missingEvidence: exploredCount < 2 ? ["Explore at least 2 career paths in the catalog"] : [],
      },
      {
        key: "curiosity-activities",
        title: "Curiosity & Hands-on Activities",
        score: actScore,
        weight: weights.act,
        weightedScore: Math.round(actScore * weights.act),
        maxScore: Math.round(100 * weights.act),
        statusText: actScore >= 70 ? "Active extracurricular interests" : "Needs hands-on hobby exploration",
        missingEvidence: [],
      },
      {
        key: "planning",
        title: "10th Board Study Discipline",
        score: planScore,
        weight: weights.plan,
        weightedScore: Math.round(planScore * weights.plan),
        maxScore: Math.round(100 * weights.plan),
        statusText: planScore >= 70 ? "Structured study routine" : "Study budget below 5 hrs/wk",
        missingEvidence: hours < 5 ? ["Study schedule under 5 hours per week"] : [],
      },
    ];
  } else if (stage === "class-12") {
    // Stage 2: Class 12 / Intermediate (Entrance exams, course/college target, stream mastery)
    const c12 = profile.stageData.class12;
    const stream = c12?.stream || "MPC";
    const streamScore = stream ? 85 : 40;
    const exams = c12?.entranceExamInterests || [];
    const examScore = Math.min(exams.length * 45, 95);
    const colleges = c12?.targetColleges || [];
    const collegeScore = colleges.length > 0 ? 80 : 35;
    const currentActions = new Set(profile.discoveryOutputs.completedActionIds || []);
    const prepScore = currentActions.size > 0 ? 80 : 40;
    const hours = profile.identity.weeklyHoursAvailable;
    const timelineScore = hours >= 8 && profile.discoveryTraits.twelveMonthGoal ? 90 : 50;

    const weights = { stream: 0.25, entrance: 0.25, college: 0.20, prep: 0.15, timeline: 0.15 };
    categories = [
      {
        key: "stream-mastery",
        title: "Intermediate Stream Depth",
        score: streamScore,
        weight: weights.stream,
        weightedScore: Math.round(streamScore * weights.stream),
        maxScore: Math.round(100 * weights.stream),
        statusText: `Focused on ${stream} subjects`,
        missingEvidence: !stream ? ["Intermediate stream not set"] : [],
      },
      {
        key: "entrance-readiness",
        title: "Entrance Exam Targets",
        score: examScore,
        weight: weights.entrance,
        weightedScore: Math.round(examScore * weights.entrance),
        maxScore: Math.round(100 * weights.entrance),
        statusText: exams.length > 0 ? `Targeting: ${exams.slice(0, 2).join(", ")}` : "No exams targeted",
        missingEvidence: exams.length === 0 ? ["Target entrance exams (JEE, NEET, CUET, EAPCET) not selected"] : [],
      },
      {
        key: "college-shortlist",
        title: "Target College & UG Degree",
        score: collegeScore,
        weight: weights.college,
        weightedScore: Math.round(collegeScore * weights.college),
        maxScore: Math.round(100 * weights.college),
        statusText: colleges.length > 0 ? "Target colleges shortlisted" : "Colleges not yet shortlisted",
        missingEvidence: colleges.length === 0 ? ["Shortlist 3+ target colleges or universities"] : [],
      },
      {
        key: "foundations-aptitude",
        title: "Aptitude & Problem Solving",
        score: prepScore,
        weight: weights.prep,
        weightedScore: Math.round(prepScore * weights.prep),
        maxScore: Math.round(100 * weights.prep),
        statusText: prepScore >= 70 ? "Active mock & problem practice" : "Needs structured question practice",
        missingEvidence: currentActions.size === 0 ? ["Complete starter entrance prep checklist"] : [],
      },
      {
        key: "timeline-planning",
        title: "Admissions Timeline & Pacing",
        score: timelineScore,
        weight: weights.timeline,
        weightedScore: Math.round(timelineScore * weights.timeline),
        maxScore: Math.round(100 * weights.timeline),
        statusText: timelineScore >= 75 ? "Consistent study routine" : "Pacing needs refinement",
        missingEvidence: hours < 8 ? ["Target at least 8 hours/week for competitive admissions"] : [],
      },
    ];
  } else if (stage === "post-graduate") {
    // Stage 4: After Graduation (Job search, technical interview prep, deployed projects)
    const requiredSkills = career.coreSkills;
    let totalSkillPoints = 0;
    requiredSkills.forEach((req) => {
      const prof = skillMap.get(req.skillId) ?? "none";
      if (prof === "intermediate") totalSkillPoints += 100;
      else if (prof === "beginner") totalSkillPoints += 50;
    });
    const skillsScore = requiredSkills.length > 0 ? Math.round(totalSkillPoints / requiredSkills.length) : 50;

    const completedProjects = new Set(profile.discoveryOutputs.completedProjectTitles ?? []);
    const projScore = Math.min(completedProjects.size * 50, 100);

    const completedActions = new Set(profile.discoveryOutputs.completedActionIds ?? []);
    const interviewScore = completedActions.has("action-interview-prep") ? 90 : completedActions.size > 0 ? 60 : 30;

    const pipelineScore = profile.careerState.targetCareerId ? 80 : 35;
    const hours = profile.identity.weeklyHoursAvailable;
    const strategyScore = hours >= 10 && profile.discoveryTraits.twelveMonthGoal ? 85 : 45;

    const weights = { skills: 0.30, portfolio: 0.25, interview: 0.20, pipeline: 0.15, strategy: 0.10 };
    categories = [
      {
        key: "technical-competence",
        title: "Core Technical Competence",
        score: skillsScore,
        weight: weights.skills,
        weightedScore: Math.round(skillsScore * weights.skills),
        maxScore: Math.round(100 * weights.skills),
        statusText: skillsScore >= 70 ? "Production-ready skillset" : "Skill gaps require practice",
        missingEvidence: skillsScore < 60 ? ["Level up core skills to Intermediate"] : [],
      },
      {
        key: "deployed-portfolio",
        title: "Live Project Portfolio",
        score: projScore,
        weight: weights.portfolio,
        weightedScore: Math.round(projScore * weights.portfolio),
        maxScore: Math.round(100 * weights.portfolio),
        statusText: projScore >= 70 ? "Projects built & demonstrated" : "Needs 1-2 deployed applications",
        missingEvidence: completedProjects.size === 0 ? ["Build and deploy 1 practical capstone project"] : [],
      },
      {
        key: "interview-readiness",
        title: "Interview & Competitive Prep",
        score: interviewScore,
        weight: weights.interview,
        weightedScore: Math.round(interviewScore * weights.interview),
        maxScore: Math.round(100 * weights.interview),
        statusText: interviewScore >= 70 ? "Technical interview drills complete" : "Needs mock interview practice",
        missingEvidence: interviewScore < 60 ? ["Complete technical interview drills and system basics"] : [],
      },
      {
        key: "job-pipeline",
        title: "Target Role & Opportunities",
        score: pipelineScore,
        weight: weights.pipeline,
        weightedScore: Math.round(pipelineScore * weights.pipeline),
        maxScore: Math.round(100 * weights.pipeline),
        statusText: pipelineScore >= 70 ? "Target role pinned" : "Target role undecided",
        missingEvidence: !profile.careerState.targetCareerId ? ["Pin primary target role"] : [],
      },
      {
        key: "preparation-discipline",
        title: "Weekly Preparation Budget",
        score: strategyScore,
        weight: weights.strategy,
        weightedScore: Math.round(strategyScore * weights.strategy),
        maxScore: Math.round(100 * weights.strategy),
        statusText: strategyScore >= 75 ? "Active weekly job prep" : "Prep time below 10 hrs/wk",
        missingEvidence: hours < 10 ? ["Allocate at least 10 hrs/week for job preparation"] : [],
      },
    ];
  } else if (stage === "working-professional") {
    // Stage 5: Working Professional (Skill delta, system architecture, promotion / transition)
    const requiredSkills = career.coreSkills;
    let totalSkillPoints = 0;
    requiredSkills.forEach((req) => {
      const prof = skillMap.get(req.skillId) ?? "none";
      if (prof === "intermediate") totalSkillPoints += 100;
      else if (prof === "beginner") totalSkillPoints += 50;
    });
    const deltaScore = requiredSkills.length > 0 ? Math.round(totalSkillPoints / requiredSkills.length) : 55;

    const completedProjects = new Set(profile.discoveryOutputs.completedProjectTitles ?? []);
    const archScore = completedProjects.size > 0 ? 85 : 40;

    const wp = profile.stageData.workingProfessional;
    const strategyScore = wp?.targetRole && wp.transitionGoal ? 90 : 45;

    const completedActions = new Set(profile.discoveryOutputs.completedActionIds ?? []);
    const upskillScore = completedActions.size > 1 ? 85 : completedActions.size === 1 ? 60 : 35;

    const brandScore = profile.discoveryTraits.twelveMonthGoal ? 80 : 40;

    const weights = { delta: 0.30, architecture: 0.25, strategy: 0.20, upskill: 0.15, brand: 0.10 };
    categories = [
      {
        key: "skill-delta",
        title: "Target Role Skill Delta",
        score: deltaScore,
        weight: weights.delta,
        weightedScore: Math.round(deltaScore * weights.delta),
        maxScore: Math.round(100 * weights.delta),
        statusText: deltaScore >= 70 ? "Skill delta closing quickly" : "Advanced skills required for target role",
        missingEvidence: deltaScore < 60 ? ["Master target technologies required for senior level"] : [],
      },
      {
        key: "system-architecture",
        title: "System Architecture Projects",
        score: archScore,
        weight: weights.architecture,
        weightedScore: Math.round(archScore * weights.architecture),
        maxScore: Math.round(100 * weights.architecture),
        statusText: archScore >= 75 ? "End-to-end system design verified" : "Build microservices/cloud capstone",
        missingEvidence: completedProjects.size === 0 ? ["Document a system architecture or high-scale capstone"] : [],
      },
      {
        key: "transition-strategy",
        title: "Promotion & Switch Strategy",
        score: strategyScore,
        weight: weights.strategy,
        weightedScore: Math.round(strategyScore * weights.strategy),
        maxScore: Math.round(100 * weights.strategy),
        statusText: strategyScore >= 80 ? `Target: ${wp?.targetRole || career.title}` : "Strategy undefined",
        missingEvidence: !wp?.targetRole ? ["Define target role and transition timeline"] : [],
      },
      {
        key: "high-yield-upskilling",
        title: "High-Yield Upskilling Activity",
        score: upskillScore,
        weight: weights.upskill,
        weightedScore: Math.round(upskillScore * weights.upskill),
        maxScore: Math.round(100 * weights.upskill),
        statusText: upskillScore >= 70 ? "Active upskilling pace" : "Pending weekly learning milestones",
        missingEvidence: completedActions.size === 0 ? ["Complete current role skill delta checklist"] : [],
      },
      {
        key: "professional-brand",
        title: "Industry Standing & Visibility",
        score: brandScore,
        weight: weights.brand,
        weightedScore: Math.round(brandScore * weights.brand),
        maxScore: Math.round(100 * weights.brand),
        statusText: brandScore >= 75 ? "Clear transition narrative" : "Update professional summary & narrative",
        missingEvidence: [],
      },
    ];
  } else {
    // Default: Undergraduate Engineering (Existing)
    const requiredSkills = career.coreSkills;
    let totalSkillPoints = 0;
    let noneCount = 0;
    requiredSkills.forEach((req) => {
      const prof = skillMap.get(req.skillId) ?? "none";
      if (prof === "intermediate") totalSkillPoints += 100;
      else if (prof === "beginner") totalSkillPoints += 50;
      else {
        totalSkillPoints += 0;
        noneCount++;
      }
    });
    const skillsScore = requiredSkills.length > 0 ? Math.round(totalSkillPoints / requiredSkills.length) : 50;
    const skillsMissing = noneCount > 0 ? [`${noneCount} required skill(s) currently at 'None' proficiency`] : [];

    const roadmapsObj2 = profile.discoveryOutputs.roadmaps;
    const roadmapReport = roadmapsObj2 ? roadmapsObj2[career.id] : undefined;
    const milestones = roadmapReport?.phases.flatMap((p) => p.milestones) ?? [
      `Complete core prerequisite modules for ${career.title}`,
      `Build your first 2 starter projects`,
      `Publish code to GitHub & build README portfolio`,
    ];
    const completedMilestones = new Set(profile.discoveryOutputs.completedMilestoneTitles ?? []);
    const completedMilestoneCount = milestones.filter((m) => completedMilestones.has(m)).length;
    const milestonesScore = milestones.length > 0 ? Math.round((completedMilestoneCount / milestones.length) * 100) : 0;
    const milestonesMissing =
      milestones.length - completedMilestoneCount > 0
        ? [`${milestones.length - completedMilestoneCount} roadmap milestone(s) pending completion`]
        : [];

    const actions = generateNextBestActions(profile);
    const completedActionIds = new Set(profile.discoveryOutputs.completedActionIds ?? []);
    const completedActionCount = actions.filter((a) => completedActionIds.has(a.id)).length;
    const tasksScore = actions.length > 0 ? Math.round((completedActionCount / actions.length) * 100) : 50;
    const tasksMissing =
      actions.length - completedActionCount > 0
        ? [`${actions.length - completedActionCount} recommended next action(s) uncompleted`]
        : [];

    const projects = career.firstYearProjects;
    const completedProjects = new Set(profile.discoveryOutputs.completedProjectTitles ?? []);
    const completedProjectCount = projects.filter((p) => completedProjects.has(p)).length;
    const projectsScore = projects.length > 0 ? Math.round((completedProjectCount / projects.length) * 100) : 0;
    const projectsMissing =
      projects.length - completedProjectCount > 0
        ? [`${projects.length - completedProjectCount} practical project(s) not yet built`]
        : [];

    let prepPoints = 0;
    const prepMissing: string[] = [];
    if (profile.identity.fullName.trim().length > 0) prepPoints += 25;
    else prepMissing.push("Student full name not specified in profile");

    if (profile.discoveryTraits.twelveMonthGoal.trim().length > 0) prepPoints += 25;
    else prepMissing.push("12-month career goal not set");

    if (profile.identity.weeklyHoursAvailable >= 5) prepPoints += 25;
    else prepMissing.push("Weekly study hours set below recommended 5 hrs/week");

    if (profile.careerState.targetCareerId) prepPoints += 25;
    else prepMissing.push("Primary target career not pinned");

    const preparationScore = prepPoints;

    const weights = { skills: 0.30, milestones: 0.20, tasks: 0.20, projects: 0.15, preparation: 0.15 };
    categories = [
      {
        key: "skills",
        title: "Required Skill Proficiency",
        score: skillsScore,
        weight: weights.skills,
        weightedScore: Math.round(skillsScore * weights.skills),
        maxScore: Math.round(100 * weights.skills),
        statusText: skillsScore >= 70 ? "Strong skill foundation" : skillsScore >= 40 ? "Moderate skill progress" : "Early skill baseline",
        missingEvidence: skillsMissing,
      },
      {
        key: "milestones",
        title: "Roadmap Milestones",
        score: milestonesScore,
        weight: weights.milestones,
        weightedScore: Math.round(milestonesScore * weights.milestones),
        maxScore: Math.round(100 * weights.milestones),
        statusText: milestonesScore >= 70 ? "Milestones on track" : milestonesScore > 0 ? "In progress" : "Not started",
        missingEvidence: milestonesMissing,
      },
      {
        key: "tasks",
        title: "Learning Activity & Tasks",
        score: tasksScore,
        weight: weights.tasks,
        weightedScore: Math.round(tasksScore * weights.tasks),
        maxScore: Math.round(100 * weights.tasks),
        statusText: tasksScore >= 70 ? "High task completion" : "Actions pending",
        missingEvidence: tasksMissing,
      },
      {
        key: "projects",
        title: "Practical Projects",
        score: projectsScore,
        weight: weights.projects,
        weightedScore: Math.round(projectsScore * weights.projects),
        maxScore: Math.round(100 * weights.projects),
        statusText: projectsScore >= 70 ? "Portfolio projects built" : "Projects in queue",
        missingEvidence: projectsMissing,
      },
      {
        key: "preparation",
        title: "Professional Preparation",
        score: preparationScore,
        weight: weights.preparation,
        weightedScore: Math.round(preparationScore * weights.preparation),
        maxScore: Math.round(100 * weights.preparation),
        statusText: preparationScore >= 75 ? "Profile fully configured" : "Profile setup incomplete",
        missingEvidence: prepMissing,
      },
    ];
  }

  const overallScore = categories.reduce((acc, cat) => acc + cat.weightedScore, 0);
  const missingEvidenceTotal = categories.flatMap((c) => c.missingEvidence);

  let summary = `Readiness score of ${overallScore}/100 for your stage and target career (${career.title}).`;
  if (stage === "class-10") {
    summary = `Foundation readiness score of ${overallScore}/100. Focus on finalizing your 10+2 stream and strengthening core mathematics and sciences.`;
  } else if (stage === "class-12") {
    summary = `College admissions readiness score of ${overallScore}/100. Pacing entrance exam preparation and undergraduate college shortlisting.`;
  } else if (stage === "post-graduate") {
    summary = `Job readiness score of ${overallScore}/100 for ${career.title}. Advance your deployed portfolio and technical interview drills.`;
  } else if (stage === "working-professional") {
    summary = `Career transition readiness score of ${overallScore}/100. Closing skill delta and architectural capstones for target role.`;
  }

  return {
    overallScore,
    targetCareerId: career.id,
    targetCareerTitle: career.title,
    careerStage: stage,
    categories,
    summary,
    missingEvidenceTotal,
  };
}

/**
 * Generates personalized Next Best Actions based on stage, target career, and study budget.
 */
export function generateNextBestActions(profile: StudentProfile): NextBestActionItem[] {
  const stage = profile.careerStage || "undergraduate";
  const targetCareerId =
    profile.careerState.targetCareerId ??
    profile.careerState.shortlistedCareerIds[0] ??
    profile.discoveryOutputs.recommendations[0]?.careerId ??
    CAREER_CATALOG[0].id;

  const career = getCareerTrackById(targetCareerId) ?? CAREER_CATALOG[0];
  const skillMap = new Map<string, SkillProficiency>(
    profile.currentSkills.map((s) => [s.skillId, s.proficiency])
  );

  const actions: NextBestActionItem[] = [];
  const completedIds = new Set(profile.discoveryOutputs.completedActionIds ?? []);

  if (stage === "class-10") {
    const c10 = profile.stageData.class10;
    const stream = c10?.preferredStream || "MPC";
    actions.push({
      id: "action-c10-stream",
      title: `Confirm your 10+2 Stream Choice (${stream})`,
      reason: "Choosing between MPC, BiPC, MEC, CEC, or Diploma establishes your foundational subject path.",
      estimatedHours: 2,
      priority: "high",
      category: "stream",
      completed: completedIds.has("action-c10-stream"),
      completionCriteria: "Compare subject requirements and select your top stream preference.",
    });

    actions.push({
      id: "action-c10-explore-careers",
      title: `Explore 3 Career Paths Aligned with ${stream}`,
      reason: "Early awareness of future degrees and careers prevents last-minute stream confusion.",
      estimatedHours: 1,
      priority: "high",
      category: "profile",
      completed: completedIds.has("action-c10-explore-careers"),
      completionCriteria: "Read catalog overviews and shortlist your top 2 career directions.",
    });

    actions.push({
      id: "action-c10-mini-project",
      title: "Try an Exploratory Starter Project (Python or Web Basics)",
      reason: "Building a small project provides concrete visual confirmation of your interest in tech.",
      estimatedHours: Math.min(profile.identity.weeklyHoursAvailable, 3),
      priority: "medium",
      category: "project",
      completed: completedIds.has("action-c10-mini-project"),
      completionCriteria: "Complete an introductory interactive coding or logic drill.",
    });

    actions.push({
      id: "action-c10-study-plan",
      title: "Set up a Consistent Weekly 10th Study Schedule",
      reason: "Building strong study habits now ensures strong board results and easy stream admission.",
      estimatedHours: 1,
      priority: "medium",
      category: "milestone",
      completed: completedIds.has("action-c10-study-plan"),
      completionCriteria: "Dedicate at least 5 hours per week for focused study.",
    });

    return actions;
  }

  if (stage === "class-12") {
    const c12 = profile.stageData.class12;
    const topExam = c12?.entranceExamInterests?.[0] || "JEE Main / State CET";
    actions.push({
      id: "action-c12-exam-checklist",
      title: `Review Core Syllabus for ${topExam}`,
      reason: "High-weightage topics in physics, math, or biology yield the highest percentile gains.",
      estimatedHours: 3,
      priority: "high",
      category: "exam",
      completed: completedIds.has("action-c12-exam-checklist"),
      completionCriteria: "Review previous year topic weightages and mark completed chapters.",
    });

    actions.push({
      id: "action-c12-college-shortlist",
      title: "Shortlist 5 Target Colleges and Check Eligibility Cutoffs",
      reason: "Knowing branch cutoffs helps benchmark mock test target percentiles.",
      estimatedHours: 2,
      priority: "high",
      category: "profile",
      completed: completedIds.has("action-c12-college-shortlist"),
      completionCriteria: "Add at least 3 colleges to your target list in the College Explorer.",
    });

    actions.push({
      id: "action-c12-mock-drill",
      title: "Complete 1 Full-Length Timed Sectional Mock Test",
      reason: "Time management and negative marking discipline are critical for competitive exams.",
      estimatedHours: Math.min(profile.identity.weeklyHoursAvailable, 4),
      priority: "medium",
      category: "milestone",
      completed: completedIds.has("action-c12-mock-drill"),
      completionCriteria: "Solve 30 practice questions under timed conditions.",
    });

    actions.push({
      id: "action-c12-ug-degree",
      title: `Lock in Primary Undergraduate Degree Target`,
      reason: "Having a clear degree target (B.Tech, MBBS, B.Sc, B.Com) informs entrance strategy.",
      estimatedHours: 1,
      priority: "medium",
      category: "profile",
      completed: completedIds.has("action-c12-ug-degree"),
      completionCriteria: "Confirm your primary undergraduate degree preference.",
    });

    return actions;
  }

  if (stage === "post-graduate") {
    actions.push({
      id: "action-pg-resume-audit",
      title: "Conduct an ATS Resume & Portfolio Audit",
      reason: "Ensure your resume passes ATS keyword screeners for entry-level engineering roles.",
      estimatedHours: 2,
      priority: "high",
      category: "profile",
      completed: completedIds.has("action-pg-resume-audit"),
      completionCriteria: "Format resume with action verbs, metrics, and links to live repositories.",
    });

    actions.push({
      id: "action-pg-deploy-project",
      title: `Deploy a Full-Stack Capstone Project for ${career.title}`,
      reason: "A live URL with GitHub documentation is the single most verified proof of job readiness.",
      estimatedHours: Math.min(profile.identity.weeklyHoursAvailable, 6),
      priority: "high",
      category: "project",
      completed: completedIds.has("action-pg-deploy-project"),
      completionCriteria: "Deploy web app or API to cloud hosting and verify live demo works.",
    });

    actions.push({
      id: "action-pg-interview-prep",
      title: "Complete 5 Mock Technical Interview Questions",
      reason: "Practicing data structures and core concept explanations builds interview confidence.",
      estimatedHours: 3,
      priority: "medium",
      category: "milestone",
      completed: completedIds.has("action-pg-interview-prep"),
      completionCriteria: "Solve and explain 5 technical problems aloud using STAR format.",
    });

    actions.push({
      id: "action-pg-pipeline",
      title: "Submit 3 Targeted Applications for Entry-Level Roles",
      reason: "Consistent application cadence combined with portfolio demonstration drives interview callbacks.",
      estimatedHours: 2,
      priority: "medium",
      category: "milestone",
      completed: completedIds.has("action-pg-pipeline"),
      completionCriteria: "Identify 3 verified openings and apply with tailored resume.",
    });

    return actions;
  }

  if (stage === "working-professional") {
    actions.push({
      id: "action-wp-skill-delta",
      title: `Map Skill Delta for Target Role (${career.title})`,
      reason: "Identify exactly which tools and architectural patterns separate your current level from senior target roles.",
      estimatedHours: 2,
      priority: "high",
      category: "profile",
      completed: completedIds.has("action-wp-skill-delta"),
      completionCriteria: "Check required skill gaps in the Skill Gap Diagnostics tab.",
    });

    actions.push({
      id: "action-wp-system-design",
      title: "Design a High-Scale System Architecture Capstone",
      reason: "System design and distributed systems fluency are primary evaluators in lateral engineering hiring.",
      estimatedHours: Math.min(profile.identity.weeklyHoursAvailable, 6),
      priority: "high",
      category: "project",
      completed: completedIds.has("action-wp-system-design"),
      completionCriteria: "Document architecture, data flow, caching, and database trade-offs in a GitHub repo.",
    });

    actions.push({
      id: "action-wp-linkedin",
      title: "Revamp LinkedIn & Project Portfolio Narrative",
      reason: "Inbound recruiter outreach increases dramatically when your profile highlights business impact and modern tech.",
      estimatedHours: 2,
      priority: "medium",
      category: "profile",
      completed: completedIds.has("action-wp-linkedin"),
      completionCriteria: "Update headline, featured projects, and quantified impact bullets.",
    });

    actions.push({
      id: "action-wp-upskill",
      title: "Complete 1 Advanced Module in Cloud or Microservices",
      reason: "Modern production engineering standards require hands-on fluency in containers, CI/CD, and cloud services.",
      estimatedHours: 4,
      priority: "medium",
      category: "skill",
      completed: completedIds.has("action-wp-upskill"),
      completionCriteria: "Complete practical exercises in the Learn & Upskill module.",
    });

    return actions;
  }

  // Undergraduate Engineering (Default)
  if (!profile.careerState.targetCareerId) {
    actions.push({
      id: "action-pin-target",
      title: `Pin your Primary Target Career (${career.title})`,
      reason: "Locking in your primary target career aligns all downstream modules, roadmaps, and AI recommendations.",
      estimatedHours: 1,
      priority: "high",
      category: "profile",
      completed: completedIds.has("action-pin-target"),
      completionCriteria: "Select and confirm your primary target career in the Overview tab.",
    });
  }

  const missingSkills = career.coreSkills.filter((s) => (skillMap.get(s.skillId) ?? "none") === "none");
  if (missingSkills.length > 0) {
    const topMissing = missingSkills[0];
    actions.push({
      id: `action-skill-${topMissing.skillId}`,
      title: `Build baseline proficiency in ${topMissing.name}`,
      reason: `${topMissing.name} is a ${topMissing.priority} prerequisite for ${career.title}.`,
      estimatedHours: Math.min(profile.identity.weeklyHoursAvailable, 4),
      priority: topMissing.priority === "foundation" ? "high" : "medium",
      category: "skill",
      relatedSkillId: topMissing.skillId,
      completed: completedIds.has(`action-skill-${topMissing.skillId}`),
      completionCriteria: `Complete introductory exercises and update your proficiency to Beginner or Intermediate.`,
    });
  }

  if (career.firstYearProjects.length > 0) {
    const proj = career.firstYearProjects[0];
    const completedProjects = new Set(profile.discoveryOutputs.completedProjectTitles ?? []);
    const isProjDone = completedProjects.has(proj);
    if (!isProjDone) {
      actions.push({
        id: `action-project-${career.id}-0`,
        title: `Start Practical Project: ${proj}`,
        reason: "Hands-on projects are the single highest-signal credential for college recruiters and internship interviewers.",
        estimatedHours: Math.min(profile.identity.weeklyHoursAvailable * 2, 8),
        priority: "high",
        category: "project",
        completed: completedIds.has(`action-project-${career.id}-0`),
        completionCriteria: "Complete prototype implementation and publish repository to GitHub.",
      });
    }
  }

  actions.push({
    id: `action-roadmap-${career.id}-1`,
    title: `Complete Week 1–2 Roadmap Milestones for ${career.title}`,
    reason: "Structured pacing ensures steady accumulation of technical competence without burnout.",
    estimatedHours: Math.max(2, Math.round(profile.identity.weeklyHoursAvailable / 2)),
    priority: "medium",
    category: "milestone",
    completed: completedIds.has(`action-roadmap-${career.id}-1`),
    completionCriteria: "Review phase deliverables and verify completion checklist.",
  });

  return actions;
}
