import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createDefaultStudentProfile,
  type FutureModuleId,
  type StudentProfile,
} from "../domain/types.ts";
import type {
  AiExecutionMetadata,
  AiExecutionSource,
  AiProviderStatusSnapshot,
  CareerAgentResponse,
  CareerAgentTurn,
  CareerComparisonResponse,
  CareerRoadmapResponse,
  LearningPlanResponse,
  RecommendResponsePayload,
  SkillGapResponsePayload,
} from "../domain/aiTypes.ts";
import { CAREER_CATALOG, getCareerTrackById } from "../data/careerCatalog.ts";
import type { ProfileRepository } from "../repositories/ProfileRepository.ts";
import { LocalStorageProfileRepository } from "../repositories/LocalStorageProfileRepository.ts";

export type DiscoverSubView = "overview" | "explore" | "compare" | "skill-gaps";
export type WorkspaceView = DiscoverSubView | "roadmap" | "learn" | "build" | "opportunities" | "identity" | "jobs" | "agent" | "intelligence";

export interface DiscoverNavItem {
  id: DiscoverSubView;
  label: string;
  breadcrumbTitle: string;
}

export const DISCOVER_NAV_ITEMS: DiscoverNavItem[] = [
  { id: "overview", label: "Overview", breadcrumbTitle: "Overview" },
  { id: "explore", label: "Explore", breadcrumbTitle: "Explore Catalog" },
  { id: "compare", label: "Compare", breadcrumbTitle: "Compare Paths" },
  { id: "skill-gaps", label: "Skill Gaps", breadcrumbTitle: "Skill Gaps" },
];

export interface UpcomingModuleItem {
  id: FutureModuleId | "intelligence";
  label: string;
  statusLabel: "Coming Soon" | "Active";
  interactive: boolean;
  viewId?: "roadmap" | "learn" | "build" | "opportunities" | "identity" | "jobs" | "agent" | "intelligence";
}

export const UPCOMING_MODULES: UpcomingModuleItem[] = [
  { id: "intelligence", label: "Career Intelligence", statusLabel: "Active", interactive: true, viewId: "intelligence" },
  { id: "roadmap", label: "Roadmap", statusLabel: "Active", interactive: true, viewId: "roadmap" },
  { id: "learn", label: "Learn & Upskill", statusLabel: "Active", interactive: true, viewId: "learn" },
  { id: "build", label: "Build & Showcase", statusLabel: "Active", interactive: true, viewId: "build" },
  { id: "opportunities", label: "Opportunities", statusLabel: "Active", interactive: true, viewId: "opportunities" },
  { id: "identity", label: "Professional Identity", statusLabel: "Active", interactive: true, viewId: "identity" },
  { id: "jobs", label: "Internships & Jobs", statusLabel: "Active", interactive: true, viewId: "jobs" },
  { id: "agent", label: "AI Career Agent", statusLabel: "Active", interactive: true, viewId: "agent" },
];

export interface CareerOSContextValue {
  profile: StudentProfile;
  hasSavedProfile: boolean;
  isHydrated: boolean;
  activeView: WorkspaceView;
  setActiveView: (view: WorkspaceView) => void;
  wizardOpen: boolean;
  startOnboarding: () => void;
  openProfileEditor: () => void;
  closeProfileEditor: () => void;
  saveProfile: (nextProfile: StudentProfile) => Promise<StudentProfile>;
  resetProfile: () => Promise<void>;
  exportProfileJson: () => Promise<string>;
  importProfileJson: (rawJson: string) => Promise<StudentProfile>;
  recommendationsLoading: boolean;
  recommendationsError: string | null;
  generateRecommendations: (overrideProfile?: StudentProfile) => Promise<void>;
  comparisonLoading: boolean;
  comparisonError: string | null;
  generateComparison: (careerIds: string[]) => Promise<void>;
  pinTargetCareer: (careerId: string) => Promise<void>;
  toggleShortlistCareer: (careerId: string) => Promise<void>;
  markCareerExplored: (careerId: string) => Promise<void>;
  selectedSkillGapCareerId: string;
  setSelectedSkillGapCareerId: (careerId: string) => void;
  openSkillGapsForCareer: (careerId: string) => void;
  skillGapLoading: boolean;
  skillGapError: string | null;
  runSkillGapAnalysis: (careerId: string) => Promise<void>;
  selectedRoadmapCareerId: string;
  setSelectedRoadmapCareerId: (careerId: string) => void;
  roadmapLoading: boolean;
  roadmapError: string | null;
  generateRoadmap: (careerId: string) => Promise<void>;
  selectedLearnCareerId: string;
  setSelectedLearnCareerId: (careerId: string) => void;
  learningPlanLoading: boolean;
  learningPlanError: string | null;
  generateLearningPlan: (careerId: string, focusSkillIds?: string[]) => Promise<void>;
  agentLoading: boolean;
  agentError: string | null;
  sendAgentMessage: (message: string) => Promise<void>;
  clearAgentHistory: () => Promise<void>;
  aiStatus: {
    ok: boolean;
    snapshot: AiProviderStatusSnapshot;
  } | null;
  aiStatusLoading: boolean;
  refreshAiStatus: (probe?: boolean) => Promise<void>;
  multiAgentRun: MultiAgentAssessmentClientRun | null;
  multiAgentLoading: boolean;
  multiAgentError: string | null;
  multiAgentAllFailed: boolean;
  runMultiAgentAssessment: (options?: { allowFallback?: boolean }) => Promise<void>;
  catalogCount: number;
  targetCareerTitle: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  clearFeedback: () => void;
  theme: "dark" | "light";
  toggleTheme: () => void;
}

export interface MultiAgentAssessmentClientRun {
  assessmentId: string;
  profileId: string;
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
  };
  consolidatedReport?: {
    assessmentId: string;
    generatedAt: string;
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
    };
    sections: Record<number, any>;
  };
  startedAt: string;
  completedAt?: string;
}

const CareerOSContext = createContext<CareerOSContextValue | null>(null);

async function parseJsonApiResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const rawText = await res.text();
  if (!rawText.trim()) {
    throw new Error(`${fallbackError} (empty response, HTTP ${res.status}).`);
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    const contentType = res.headers.get("content-type") ?? "";
    const looksLikeHtml = /^\s*</.test(rawText) || contentType.includes("text/html");
    if (looksLikeHtml) {
      throw new Error(
        `CareerOS API returned HTML instead of JSON (HTTP ${res.status}). Please retry in a moment or verify the backend server is handling /api routes.`
      );
    }
    throw new Error(`${fallbackError} (invalid JSON response, HTTP ${res.status}).`);
  }
}

function buildApiError(
  payload: { error?: string; details?: string[] },
  fallback: string
): Error {
  const detailSuffix =
    Array.isArray(payload.details) && payload.details.length > 0
      ? ` (${payload.details.join(" ")})`
      : "";
  return new Error((payload.error ?? fallback) + detailSuffix);
}

export interface CareerOSProviderProps {
  children: ReactNode;
  repository?: ProfileRepository;
}

export function CareerOSProvider({ children, repository }: CareerOSProviderProps) {
  const repo = useMemo(
    () => repository ?? new LocalStorageProfileRepository(),
    [repository]
  );

  const [profile, setProfile] = useState<StudentProfile>(() =>
    createDefaultStudentProfile()
  );
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeView, setActiveView] = useState<WorkspaceView>("overview");
  const [wizardOpen, setWizardOpen] = useState(false);

  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState<string | null>(null);

  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState<string | null>(null);

  const [selectedSkillGapCareerId, setSelectedSkillGapCareerId] = useState<string>(
    () => CAREER_CATALOG[0].id
  );
  const [skillGapLoading, setSkillGapLoading] = useState(false);
  const [skillGapError, setSkillGapError] = useState<string | null>(null);

  const [selectedRoadmapCareerId, setSelectedRoadmapCareerId] = useState<string>(
    () => CAREER_CATALOG[0].id
  );
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);

  const [selectedLearnCareerId, setSelectedLearnCareerId] = useState<string>(
    () => CAREER_CATALOG[0].id
  );
  const [learningPlanLoading, setLearningPlanLoading] = useState(false);
  const [learningPlanError, setLearningPlanError] = useState<string | null>(null);

  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const [aiStatus, setAiStatus] = useState<{
    ok: boolean;
    snapshot: AiProviderStatusSnapshot;
  } | null>(null);
  const [aiStatusLoading, setAiStatusLoading] = useState(false);

  const [multiAgentRun, setMultiAgentRun] = useState<MultiAgentAssessmentClientRun | null>(null);
  const [multiAgentLoading, setMultiAgentLoading] = useState(false);
  const [multiAgentError, setMultiAgentError] = useState<string | null>(null);
  const [multiAgentAllFailed, setMultiAgentAllFailed] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("utkarsh_careeros_theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    localStorage.setItem("utkarsh_careeros_theme", theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  useEffect(() => {
    let active = true;
    repo
      .load()
      .then((loaded) => {
        if (!active) return;
        if (loaded) {
          setProfile(loaded);
          setHasSavedProfile(true);
          setWizardOpen(!loaded.moduleProgress.discoverCompleted);
          const preferredCareer =
            loaded.careerState.targetCareerId ??
            loaded.careerState.shortlistedCareerIds[0] ??
            loaded.discoveryOutputs.recommendations[0]?.careerId ??
            CAREER_CATALOG[0].id;
          setSelectedSkillGapCareerId(preferredCareer);
          setSelectedRoadmapCareerId(preferredCareer);
          setSelectedLearnCareerId(preferredCareer);
        } else {
          setProfile(createDefaultStudentProfile());
          setHasSavedProfile(false);
          setWizardOpen(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load stored profile."
        );
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [repo]);

  const refreshAiStatus = useCallback(async (probe = false) => {
    setAiStatusLoading(true);
    try {
      const url = probe ? "/api/ai/status?probe=true" : "/api/ai/status";
      const res = await fetch(url);
      if (!res.ok) return;
      const payload = await parseJsonApiResponse<{
        ok: boolean;
        snapshot: AiProviderStatusSnapshot;
      }>(res, "Unable to inspect AI status");
      if (payload && payload.snapshot) {
        setAiStatus({ ok: Boolean(payload.ok), snapshot: payload.snapshot });
      }
    } catch {
      // Ignore silent background status check failures
    } finally {
      setAiStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAiStatus(false);
  }, [refreshAiStatus]);

  const clearFeedback = useCallback(() => {
    setStatusMessage(null);
    setErrorMessage(null);
  }, []);

  const startOnboarding = useCallback(() => {
    setActiveView("overview");
    setWizardOpen(true);
  }, []);

  const openProfileEditor = useCallback(() => {
    setActiveView("overview");
    setWizardOpen(true);
  }, []);

  const closeProfileEditor = useCallback(() => {
    setWizardOpen(false);
  }, []);

  const saveProfile = useCallback(
    async (nextProfile: StudentProfile) => {
      setErrorMessage(null);
      const saved = await repo.save(nextProfile);
      setProfile(saved);
      setHasSavedProfile(true);
      if (saved.moduleProgress.discoverCompleted) {
        setStatusMessage("Student profile saved.");
      }
      return saved;
    },
    [repo]
  );

  const generateRecommendations = useCallback(
    async (overrideProfile?: StudentProfile) => {
      const sourceProfile = overrideProfile ?? profile;
      setRecommendationsLoading(true);
      setRecommendationsError(null);

      try {
        const res = await fetch("/api/discover/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: sourceProfile }),
        });

        const payload = await parseJsonApiResponse<
          Partial<RecommendResponsePayload> & { error?: string; details?: string[] }
        >(res, "Unable to generate career recommendations");

        if (!res.ok || !Array.isArray(payload.recommendations)) {
          throw buildApiError(payload, "Unable to generate career recommendations.");
        }

        const nextProfile: StudentProfile = {
          ...sourceProfile,
          discoveryOutputs: {
            ...sourceProfile.discoveryOutputs,
            recommendations: payload.recommendations,
            recommendationMethodology: payload.methodologyNote,
            recommendationAiMeta: payload.aiMeta,
            profileDirtySinceLastRecommend: false,
          },
        };

        const saved = await repo.save(nextProfile);
        setProfile(saved);
        setHasSavedProfile(true);
        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? "Career recommendations updated via deterministic rule-based fallback (Not AI-generated)."
            : "Personalized career recommendations updated."
        );
        void refreshAiStatus(false);
      } catch (err) {
        setRecommendationsError(
          err instanceof Error
            ? err.message
            : "Failed to generate recommendations. Please retry."
        );
      } finally {
        setRecommendationsLoading(false);
      }
    },
    [profile, repo, refreshAiStatus]
  );

  const generateComparison = useCallback(
    async (careerIds: string[]) => {
      setComparisonLoading(true);
      setComparisonError(null);

      try {
        const res = await fetch("/api/discover/compare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile, careerIds }),
        });

        const payload = await parseJsonApiResponse<
          Partial<CareerComparisonResponse> & { error?: string; details?: string[] }
        >(res, "Unable to compare shortlisted careers");

        if (!res.ok || !payload.comparisonSummary || !Array.isArray(payload.careerBreakdowns)) {
          throw buildApiError(payload, "Unable to compare shortlisted careers.");
        }

        const nextProfile: StudentProfile = {
          ...profile,
          discoveryOutputs: {
            ...profile.discoveryOutputs,
            comparisonAnalysis: payload as CareerComparisonResponse,
          },
        };

        const saved = await repo.save(nextProfile);
        setProfile(saved);
        setHasSavedProfile(true);
        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? "Career comparison prepared using deterministic rule-based fallback."
            : "Career comparison updated."
        );
      } catch (err) {
        setComparisonError(
          err instanceof Error ? err.message : "Failed to compare career paths."
        );
      } finally {
        setComparisonLoading(false);
      }
    },
    [profile, repo]
  );

  const pinTargetCareer = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      const isAlreadyPinned = profile.careerState.targetCareerId === careerId;
      const nextTarget = isAlreadyPinned ? null : careerId;
      const nextProfile: StudentProfile = {
        ...profile,
        careerState: {
          ...profile.careerState,
          targetCareerId: nextTarget,
        },
      };

      const saved = await repo.save(nextProfile);
      setProfile(saved);
      setHasSavedProfile(true);
      if (nextTarget) {
        setSelectedSkillGapCareerId(nextTarget);
        setSelectedRoadmapCareerId(nextTarget);
        setSelectedLearnCareerId(nextTarget);
      }
      setStatusMessage(
        nextTarget
          ? `Pinned "${track.title}" as your Primary Target Career.`
          : `Unpinned "${track.title}" as target career.`
      );
    },
    [profile, repo]
  );

  const toggleShortlistCareer = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      const current = profile.careerState.shortlistedCareerIds;
      const already = current.includes(careerId);
      if (!already && current.length >= 3) {
        setErrorMessage("Shortlist is limited to 3 careers. Remove one from Compare or Explore first.");
        return;
      }

      const nextShortlist = already
        ? current.filter((id) => id !== careerId)
        : [...current, careerId];

      const nextProfile: StudentProfile = {
        ...profile,
        careerState: {
          ...profile.careerState,
          shortlistedCareerIds: nextShortlist,
        },
      };

      const saved = await repo.save(nextProfile);
      setProfile(saved);
      setHasSavedProfile(true);
      setErrorMessage(null);
      setStatusMessage(
        already
          ? `Removed "${track.title}" from comparison shortlist.`
          : `Added "${track.title}" to comparison shortlist (${nextShortlist.length}/3).`
      );
    },
    [profile, repo]
  );

  const markCareerExplored = useCallback(
    async (careerId: string) => {
      if (!getCareerTrackById(careerId)) return;
      if (profile.careerState.exploredCareerIds.includes(careerId)) return;

      const nextProfile: StudentProfile = {
        ...profile,
        careerState: {
          ...profile.careerState,
          exploredCareerIds: [...profile.careerState.exploredCareerIds, careerId],
        },
      };

      const saved = await repo.save(nextProfile);
      setProfile(saved);
      setHasSavedProfile(true);
    },
    [profile, repo]
  );

  const openSkillGapsForCareer = useCallback((careerId: string) => {
    if (getCareerTrackById(careerId)) {
      setSelectedSkillGapCareerId(careerId);
    }
    setSkillGapError(null);
    setActiveView("skill-gaps");
  }, []);

  const runSkillGapAnalysis = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      setSelectedSkillGapCareerId(careerId);
      setSkillGapLoading(true);
      setSkillGapError(null);

      try {
        const res = await fetch("/api/discover/skill-gaps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile, careerId }),
        });

        const payload = await parseJsonApiResponse<
          Partial<SkillGapResponsePayload> & { error?: string; details?: string[] }
        >(res, "Unable to complete skill-gap diagnostics");

        if (!res.ok || !payload.report) {
          throw buildApiError(payload, "Unable to complete skill-gap diagnostics.");
        }

        const nextProfile: StudentProfile = {
          ...profile,
          discoveryOutputs: {
            ...profile.discoveryOutputs,
            skillGapAnalyses: {
              ...profile.discoveryOutputs.skillGapAnalyses,
              [careerId]: {
                ...payload.report,
                aiMeta: payload.aiMeta ?? payload.report.aiMeta,
              },
            },
          },
        };

        const saved = await repo.save(nextProfile);
        setProfile(saved);
        setHasSavedProfile(true);
        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? `Skill gap diagnostic for "${track.title}" prepared via rule-based fallback.`
            : `Skill gap diagnostic updated for "${track.title}".`
        );
      } catch (err) {
        setSkillGapError(
          err instanceof Error
            ? err.message
            : "Failed to run skill-gap diagnostic. Please retry."
        );
      } finally {
        setSkillGapLoading(false);
      }
    },
    [profile, repo]
  );

  const generateRoadmap = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      setSelectedRoadmapCareerId(careerId);
      setRoadmapLoading(true);
      setRoadmapError(null);

      try {
        const res = await fetch("/api/roadmap/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile, careerId }),
        });

        const payload = await parseJsonApiResponse<
          Partial<CareerRoadmapResponse> & { error?: string; details?: string[] }
        >(res, "Unable to generate career roadmap");

        if (!res.ok || !payload.overview || !Array.isArray(payload.phases)) {
          throw buildApiError(payload, "Unable to generate career roadmap.");
        }

        const nextProfile: StudentProfile = {
          ...profile,
          discoveryOutputs: {
            ...profile.discoveryOutputs,
            roadmaps: {
              ...(profile.discoveryOutputs.roadmaps ?? {}),
              [careerId]: payload as CareerRoadmapResponse,
            },
          },
        };

        const saved = await repo.save(nextProfile);
        setProfile(saved);
        setHasSavedProfile(true);
        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? `Roadmap for "${track.title}" built via rule-based fallback.`
            : `Personalized roadmap updated for "${track.title}".`
        );
      } catch (err) {
        setRoadmapError(
          err instanceof Error ? err.message : "Failed to generate roadmap."
        );
      } finally {
        setRoadmapLoading(false);
      }
    },
    [profile, repo]
  );

  const generateLearningPlan = useCallback(
    async (careerId: string, focusSkillIds: string[] = []) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      setSelectedLearnCareerId(careerId);
      setLearningPlanLoading(true);
      setLearningPlanError(null);

      try {
        const res = await fetch("/api/learn/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile, careerId, focusSkillIds }),
        });

        const payload = await parseJsonApiResponse<
          Partial<LearningPlanResponse> & { error?: string; details?: string[] }
        >(res, "Unable to generate learning plan");

        if (!res.ok || !payload.planSummary || !Array.isArray(payload.modules)) {
          throw buildApiError(payload, "Unable to generate learning plan.");
        }

        const nextProfile: StudentProfile = {
          ...profile,
          discoveryOutputs: {
            ...profile.discoveryOutputs,
            learningPlans: {
              ...(profile.discoveryOutputs.learningPlans ?? {}),
              [careerId]: payload as LearningPlanResponse,
            },
          },
        };

        const saved = await repo.save(nextProfile);
        setProfile(saved);
        setHasSavedProfile(true);
        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? `Learning plan for "${track.title}" built via rule-based fallback.`
            : `Personalized learning plan updated for "${track.title}".`
        );
      } catch (err) {
        setLearningPlanError(
          err instanceof Error ? err.message : "Failed to generate learning plan."
        );
      } finally {
        setLearningPlanLoading(false);
      }
    },
    [profile, repo]
  );

  const sendAgentMessage = useCallback(
    async (message: string) => {
      const trimmed = message.trim();
      if (trimmed.length < 3) return;

      setAgentLoading(true);
      setAgentError(null);

      const priorHistory = profile.discoveryOutputs.agentHistory ?? [];
      const userTurn: CareerAgentTurn = {
        id: `turn_${Date.now()}_u`,
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      try {
        const res = await fetch("/api/agent/respond", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile,
            message: trimmed,
            history: priorHistory.slice(-6).map((t) => ({ role: t.role, content: t.content })),
          }),
        });

        const payload = await parseJsonApiResponse<
          Partial<CareerAgentResponse> & { error?: string; details?: string[] }
        >(res, "Unable to get AI Career Agent response");

        if (!res.ok || !payload.directAnswer || !Array.isArray(payload.actionSteps)) {
          throw buildApiError(payload, "Unable to get AI Career Agent response.");
        }

        const assistantTurn: CareerAgentTurn = {
          id: `turn_${Date.now()}_a`,
          role: "assistant",
          content: payload.directAnswer,
          timestamp: new Date().toISOString(),
          structuredResponse: payload as CareerAgentResponse,
        };

        const nextProfile: StudentProfile = {
          ...profile,
          discoveryOutputs: {
            ...profile.discoveryOutputs,
            agentHistory: [...priorHistory, userTurn, assistantTurn].slice(-20),
          },
        };

        const saved = await repo.save(nextProfile);
        setProfile(saved);
        setHasSavedProfile(true);
      } catch (err) {
        setAgentError(
          err instanceof Error ? err.message : "Failed to reach AI Career Agent."
        );
      } finally {
        setAgentLoading(false);
      }
    },
    [profile, repo]
  );

  const clearAgentHistory = useCallback(async () => {
    const nextProfile: StudentProfile = {
      ...profile,
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        agentHistory: [],
      },
    };
    const saved = await repo.save(nextProfile);
    setProfile(saved);
    setHasSavedProfile(true);
    setAgentError(null);
  }, [profile, repo]);

  const runMultiAgentAssessment = useCallback(
    async (options?: { allowFallback?: boolean }) => {
      setMultiAgentLoading(true);
      setMultiAgentError(null);
      setMultiAgentAllFailed(false);

      try {
        const res = await fetch("/api/assessment/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile,
            allowFallback: Boolean(options?.allowFallback),
          }),
        });

        const payload = await parseJsonApiResponse<
          Partial<MultiAgentAssessmentClientRun> & {
            errorCode?: string;
            error?: string;
            details?: string[];
          }
        >(res, "Unable to execute multi-agent AI assessment");

        if (!res.ok || !payload.assessmentId) {
          if (payload.errorCode === "ALL_AI_PROVIDERS_UNAVAILABLE") {
            setMultiAgentAllFailed(true);
          }
          throw buildApiError(payload, "Unable to execute multi-agent AI assessment.");
        }

        const runData = payload as MultiAgentAssessmentClientRun;
        setMultiAgentRun(runData);
        const aiSummary = runData.aiSummary ?? runData.consolidatedReport?.aiSummary;
        if (aiSummary?.completionStatus === "full-ai") {
          setStatusMessage(
            `All 7 specialist agents completed with live AI (${aiSummary.modelsUsed.join(", ")}).`
          );
        } else if (aiSummary?.completionStatus === "partial-ai") {
          setStatusMessage(
            `Multi-agent assessment completed (${aiSummary.aiGeneratedCount}/7 AI-generated, ${aiSummary.fallbackCount} fallback).`
          );
        } else {
          setStatusMessage(
            "Loaded deterministic rule-based fallback preview (Not AI-generated)."
          );
        }
        void refreshAiStatus(false);
      } catch (err) {
        setMultiAgentError(
          err instanceof Error
            ? err.message
            : "Multi-agent AI assessment failed. Please retry."
        );
      } finally {
        setMultiAgentLoading(false);
      }
    },
    [profile, refreshAiStatus]
  );

  const resetProfile = useCallback(async () => {
    setErrorMessage(null);
    setRecommendationsError(null);
    setComparisonError(null);
    setSkillGapError(null);
    setRoadmapError(null);
    setLearningPlanError(null);
    setAgentError(null);
    await repo.reset();
    setProfile(createDefaultStudentProfile());
    setHasSavedProfile(false);
    setWizardOpen(false);
    setSelectedSkillGapCareerId(CAREER_CATALOG[0].id);
    setSelectedRoadmapCareerId(CAREER_CATALOG[0].id);
    setSelectedLearnCareerId(CAREER_CATALOG[0].id);
    setActiveView("overview");
    setStatusMessage("Local profile reset to defaults.");
  }, [repo]);

  const exportProfileJson = useCallback(async () => {
    setErrorMessage(null);
    const json = await repo.exportJson();
    setStatusMessage("Profile JSON prepared for export.");
    return json;
  }, [repo]);

  const importProfileJson = useCallback(
    async (rawJson: string) => {
      setErrorMessage(null);
      const imported = await repo.importJson(rawJson);
      setProfile(imported);
      setHasSavedProfile(true);
      setWizardOpen(!imported.moduleProgress.discoverCompleted);
      setStatusMessage("Profile JSON imported.");
      return imported;
    },
    [repo]
  );

  const targetCareerTitle = useMemo(() => {
    const track = getCareerTrackById(profile.careerState.targetCareerId);
    return track?.title ?? null;
  }, [profile.careerState.targetCareerId]);

  const value = useMemo<CareerOSContextValue>(
    () => ({
      profile,
      hasSavedProfile,
      isHydrated,
      activeView,
      setActiveView,
      wizardOpen,
      startOnboarding,
      openProfileEditor,
      closeProfileEditor,
      saveProfile,
      resetProfile,
      exportProfileJson,
      importProfileJson,
      recommendationsLoading,
      recommendationsError,
      generateRecommendations,
      comparisonLoading,
      comparisonError,
      generateComparison,
      pinTargetCareer,
      toggleShortlistCareer,
      markCareerExplored,
      selectedSkillGapCareerId,
      setSelectedSkillGapCareerId,
      openSkillGapsForCareer,
      skillGapLoading,
      skillGapError,
      runSkillGapAnalysis,
      selectedRoadmapCareerId,
      setSelectedRoadmapCareerId,
      roadmapLoading,
      roadmapError,
      generateRoadmap,
      selectedLearnCareerId,
      setSelectedLearnCareerId,
      learningPlanLoading,
      learningPlanError,
      generateLearningPlan,
      agentLoading,
      agentError,
      sendAgentMessage,
      clearAgentHistory,
      aiStatus,
      aiStatusLoading,
      refreshAiStatus,
      multiAgentRun,
      multiAgentLoading,
      multiAgentError,
      multiAgentAllFailed,
      runMultiAgentAssessment,
      catalogCount: CAREER_CATALOG.length,
      targetCareerTitle,
      statusMessage,
      errorMessage,
      clearFeedback,
      theme,
      toggleTheme,
    }),
    [
      profile,
      hasSavedProfile,
      isHydrated,
      activeView,
      wizardOpen,
      startOnboarding,
      openProfileEditor,
      closeProfileEditor,
      saveProfile,
      resetProfile,
      exportProfileJson,
      importProfileJson,
      recommendationsLoading,
      recommendationsError,
      generateRecommendations,
      comparisonLoading,
      comparisonError,
      generateComparison,
      pinTargetCareer,
      toggleShortlistCareer,
      markCareerExplored,
      selectedSkillGapCareerId,
      openSkillGapsForCareer,
      skillGapLoading,
      skillGapError,
      runSkillGapAnalysis,
      selectedRoadmapCareerId,
      roadmapLoading,
      roadmapError,
      generateRoadmap,
      selectedLearnCareerId,
      learningPlanLoading,
      learningPlanError,
      generateLearningPlan,
      agentLoading,
      agentError,
      sendAgentMessage,
      clearAgentHistory,
      aiStatus,
      aiStatusLoading,
      refreshAiStatus,
      multiAgentRun,
      multiAgentLoading,
      multiAgentError,
      multiAgentAllFailed,
      runMultiAgentAssessment,
      targetCareerTitle,
      statusMessage,
      errorMessage,
      clearFeedback,
      theme,
      toggleTheme,
    ]
  );

  return (
    <CareerOSContext.Provider value={value}>{children}</CareerOSContext.Provider>
  );
}

export function useCareerOS(): CareerOSContextValue {
  const ctx = useContext(CareerOSContext);
  if (!ctx) {
    throw new Error("useCareerOS must be used within a CareerOSProvider.");
  }
  return ctx;
}
