import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createDefaultStudentProfile,
  type FutureModuleId,
  type MultiAgentAssessmentSnapshot,
  type StudentProfile,
} from "../domain/types.ts";
import type {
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
import {
  AiInFlightRegistry,
  AiRequestError,
  executeAiFetchJson,
  formatAiActionError,
  isAiRequestCancelledError,
  type AiActionKey,
} from "../domain/aiRequestClient.ts";
import {
  buildGenerationMetadata,
  bumpProfileVersionAndMarkStale,
  resolveAuthoritativeTargetCareer,
  resolveAuthoritativeTargetCareerId,
} from "../domain/profileSync.ts";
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

export type MultiAgentAssessmentClientRun = MultiAgentAssessmentSnapshot;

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
  setTargetCareer: (careerId: string) => Promise<void>;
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
  lastFailedAgentMessage: string | null;
  sendAgentMessage: (message: string) => Promise<boolean>;
  clearAgentHistory: () => Promise<void>;
  cancelAiRequest: (key: AiActionKey) => void;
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
  authoritativeTargetCareerId: string;
  authoritativeTargetCareerTitle: string;
  statusMessage: string | null;
  errorMessage: string | null;
  clearFeedback: () => void;
  theme: "dark" | "light";
  toggleTheme: () => void;
}

const CareerOSContext = createContext<CareerOSContextValue | null>(null);

const AI_REQUEST_TIMEOUT_MS = 45_000;
const MULTI_AGENT_TIMEOUT_MS = 110_000;
const AI_STATUS_TIMEOUT_MS = 14_000;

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
  const [lastFailedAgentMessage, setLastFailedAgentMessage] = useState<string | null>(null);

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

  const profileRef = useRef<StudentProfile>(profile);
  profileRef.current = profile;

  const inFlightRef = useRef<AiInFlightRegistry>(new AiInFlightRegistry());

  const syncCareerSelectorsToProfile = useCallback((nextProfile: StudentProfile) => {
    const resolvedId = resolveAuthoritativeTargetCareerId(nextProfile);
    setSelectedSkillGapCareerId(resolvedId);
    setSelectedRoadmapCareerId(resolvedId);
    setSelectedLearnCareerId(resolvedId);
  }, []);

  useEffect(() => {
    const registry = inFlightRef.current;
    return () => {
      registry.cancelAll();
    };
  }, []);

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
          profileRef.current = loaded;
          setProfile(loaded);
          setMultiAgentRun(loaded.discoveryOutputs.multiAgentAssessment ?? null);
          setHasSavedProfile(true);
          setWizardOpen(!loaded.moduleProgress.discoverCompleted);
          syncCareerSelectorsToProfile(loaded);
        } else {
          const fresh = createDefaultStudentProfile();
          profileRef.current = fresh;
          setProfile(fresh);
          setMultiAgentRun(null);
          setHasSavedProfile(false);
          setWizardOpen(false);
          syncCareerSelectorsToProfile(fresh);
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
  }, [repo, syncCareerSelectorsToProfile]);

  const mergeAndSaveProfile = useCallback(
    async (updater: (current: StudentProfile) => StudentProfile): Promise<StudentProfile> => {
      const prev = profileRef.current;
      const rawNext = updater(prev);
      const versioned = bumpProfileVersionAndMarkStale(prev, rawNext);
      const saved = await repo.save(versioned);
      profileRef.current = saved;
      setProfile(saved);
      setMultiAgentRun(saved.discoveryOutputs.multiAgentAssessment ?? null);
      setHasSavedProfile(true);
      if (prev.careerState.targetCareerId !== saved.careerState.targetCareerId) {
        syncCareerSelectorsToProfile(saved);
      }
      return saved;
    },
    [repo, syncCareerSelectorsToProfile]
  );

  const cancelAiRequest = useCallback((key: AiActionKey) => {
    const cancelled = inFlightRef.current.cancel(key);
    if (!cancelled) return;

    if (key === "recommend") {
      setRecommendationsLoading(false);
      setRecommendationsError(null);
    } else if (key === "compare") {
      setComparisonLoading(false);
      setComparisonError(null);
    } else if (key === "skill-gaps") {
      setSkillGapLoading(false);
      setSkillGapError(null);
    } else if (key === "roadmap") {
      setRoadmapLoading(false);
      setRoadmapError(null);
    } else if (key === "learn-plan") {
      setLearningPlanLoading(false);
      setLearningPlanError(null);
    } else if (key === "agent") {
      setAgentLoading(false);
      setAgentError(null);
    } else if (key === "assessment") {
      setMultiAgentLoading(false);
      setMultiAgentError(null);
    } else if (key === "ai-status") {
      setAiStatusLoading(false);
    }
    setStatusMessage("AI request cancelled.");
  }, []);

  const refreshAiStatus = useCallback(async (probe = false) => {
    const req = inFlightRef.current.begin("ai-status");
    if (!req.started) return;

    setAiStatusLoading(true);
    try {
      const url = probe ? "/api/ai/status?probe=true" : "/api/ai/status";
      const payload = await executeAiFetchJson<{
        ok: boolean;
        snapshot: AiProviderStatusSnapshot;
      }>(url, {
        method: "GET",
        timeoutMs: AI_STATUS_TIMEOUT_MS,
        signal: req.controller.signal,
        fallbackError: "Unable to inspect AI status",
        validatePayload: (raw) => {
          const obj = raw as { snapshot?: unknown };
          return obj && obj.snapshot ? null : "Invalid AI status response.";
        },
      });
      if (inFlightRef.current.isCurrent("ai-status", req.requestId)) {
        setAiStatus({ ok: Boolean(payload.ok), snapshot: payload.snapshot });
      }
    } catch {
      // Ignore silent background status check failures or cancellation
    } finally {
      if (inFlightRef.current.finish("ai-status", req.requestId)) {
        setAiStatusLoading(false);
      }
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
      const prev = profileRef.current;
      const versioned = bumpProfileVersionAndMarkStale(prev, nextProfile);
      const saved = await repo.save(versioned);
      profileRef.current = saved;
      setProfile(saved);
      setMultiAgentRun(saved.discoveryOutputs.multiAgentAssessment ?? null);
      setHasSavedProfile(true);
      if (prev.careerState.targetCareerId !== saved.careerState.targetCareerId) {
        syncCareerSelectorsToProfile(saved);
      }
      if (saved.moduleProgress.discoverCompleted) {
        setStatusMessage("Student profile saved.");
      }
      return saved;
    },
    [repo, syncCareerSelectorsToProfile]
  );

  const generateRecommendations = useCallback(
    async (overrideProfile?: StudentProfile) => {
      const req = inFlightRef.current.begin("recommend");
      if (!req.started) return;

      const sourceProfile = overrideProfile ?? profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedAcademicYear = sourceProfile.identity.academicYear;
      const capturedStage = sourceProfile.careerStage;
      const capturedTargetId = resolveAuthoritativeTargetCareerId(sourceProfile);

      setRecommendationsLoading(true);
      setRecommendationsError(null);

      try {
        const payload = await executeAiFetchJson<RecommendResponsePayload>(
          "/api/discover/recommend",
          {
            method: "POST",
            body: { profile: sourceProfile },
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to generate career recommendations",
            validatePayload: (raw) => {
              const obj = raw as Partial<RecommendResponsePayload> | null;
              return obj && Array.isArray(obj.recommendations)
                ? null
                : "Career recommendations response was missing expected match data.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("recommend", req.requestId)) return;

        let markedStaleMidFlight = false;

        await mergeAndSaveProfile((latest) => {
          const latestVersion = latest.profileVersion ?? 1;
          const changedMidFlight =
            latestVersion !== capturedVersion ||
            latest.identity.academicYear !== capturedAcademicYear ||
            latest.careerStage !== capturedStage;
          markedStaleMidFlight = changedMidFlight;

          const generationMeta = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                capturedTargetId,
                true,
                "Profile changed while recommendations were generating. Refresh to align with latest profile."
              )
            : buildGenerationMetadata(
                latest,
                resolveAuthoritativeTargetCareerId(latest),
                false
              );

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              recommendations: payload.recommendations,
              recommendationMethodology: payload.methodologyNote,
              recommendationAiMeta: payload.aiMeta,
              recommendationMeta: generationMeta,
              profileDirtySinceLastRecommend: changedMidFlight,
            },
          };
        });

        setStatusMessage(
          markedStaleMidFlight
            ? "Recommendations completed for an earlier profile version and were marked stale."
            : payload.aiMeta?.isAiGenerated === false
              ? "Career recommendations updated via deterministic rule-based fallback (Not AI-generated)."
              : "Personalized career recommendations updated."
        );
        void refreshAiStatus(false);
      } catch (err) {
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("recommend", req.requestId)) {
          setRecommendationsError(
            formatAiActionError(err, "Failed to generate recommendations. Please retry.")
          );
        }
      } finally {
        if (inFlightRef.current.finish("recommend", req.requestId)) {
          setRecommendationsLoading(false);
        }
      }
    },
    [mergeAndSaveProfile, refreshAiStatus]
  );

  const generateComparison = useCallback(
    async (careerIds: string[]) => {
      const req = inFlightRef.current.begin("compare");
      if (!req.started) return;

      const sourceProfile = profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedAcademicYear = sourceProfile.identity.academicYear;
      const capturedStage = sourceProfile.careerStage;
      const capturedTargetId = resolveAuthoritativeTargetCareerId(sourceProfile);

      setComparisonLoading(true);
      setComparisonError(null);

      try {
        const payload = await executeAiFetchJson<CareerComparisonResponse>(
          "/api/discover/compare",
          {
            method: "POST",
            body: { profile: sourceProfile, careerIds },
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to compare shortlisted careers",
            validatePayload: (raw) => {
              const obj = raw as Partial<CareerComparisonResponse> | null;
              return obj && obj.comparisonSummary && Array.isArray(obj.careerBreakdowns)
                ? null
                : "Career comparison response was missing required comparison fields.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("compare", req.requestId)) return;

        await mergeAndSaveProfile((latest) => {
          const changedMidFlight =
            (latest.profileVersion ?? 1) !== capturedVersion ||
            latest.identity.academicYear !== capturedAcademicYear ||
            latest.careerStage !== capturedStage;
          const generationContext = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                capturedTargetId,
                true,
                "Profile changed while comparison was generating."
              )
            : buildGenerationMetadata(latest, resolveAuthoritativeTargetCareerId(latest), false);

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              comparisonAnalysis: {
                ...payload,
                generationContext,
              },
            },
          };
        });

        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? "Career comparison prepared using deterministic rule-based fallback (Not AI-generated)."
            : "Career comparison updated."
        );
      } catch (err) {
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("compare", req.requestId)) {
          setComparisonError(
            formatAiActionError(err, "Failed to compare career paths. Please retry.")
          );
        }
      } finally {
        if (inFlightRef.current.finish("compare", req.requestId)) {
          setComparisonLoading(false);
        }
      }
    },
    [mergeAndSaveProfile]
  );

  const setTargetCareer = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      await mergeAndSaveProfile((latest) => ({
        ...latest,
        careerState: {
          ...latest.careerState,
          targetCareerId: careerId,
        },
      }));

      setSelectedSkillGapCareerId(careerId);
      setSelectedRoadmapCareerId(careerId);
      setSelectedLearnCareerId(careerId);
      setStatusMessage(`Active Target Career set to "${track.title}".`);
    },
    [mergeAndSaveProfile]
  );

  const pinTargetCareer = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      const isAlreadyPinned = profileRef.current.careerState.targetCareerId === careerId;
      const nextTarget = isAlreadyPinned ? null : careerId;

      const saved = await mergeAndSaveProfile((latest) => ({
        ...latest,
        careerState: {
          ...latest.careerState,
          targetCareerId: nextTarget,
        },
      }));

      syncCareerSelectorsToProfile(saved);
      setStatusMessage(
        nextTarget
          ? `Pinned "${track.title}" as your Active Target Career.`
          : `Unpinned "${track.title}" as target career.`
      );
    },
    [mergeAndSaveProfile, syncCareerSelectorsToProfile]
  );

  const toggleShortlistCareer = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      const current = profileRef.current.careerState.shortlistedCareerIds;
      const already = current.includes(careerId);
      if (!already && current.length >= 3) {
        setErrorMessage("Shortlist is limited to 3 careers. Remove one from Compare or Explore first.");
        return;
      }

      const nextShortlist = already
        ? current.filter((id) => id !== careerId)
        : [...current, careerId];

      await mergeAndSaveProfile((latest) => ({
        ...latest,
        careerState: {
          ...latest.careerState,
          shortlistedCareerIds: nextShortlist,
        },
      }));

      setErrorMessage(null);
      setStatusMessage(
        already
          ? `Removed "${track.title}" from comparison shortlist.`
          : `Added "${track.title}" to comparison shortlist (${nextShortlist.length}/3).`
      );
    },
    [mergeAndSaveProfile]
  );

  const markCareerExplored = useCallback(
    async (careerId: string) => {
      if (!getCareerTrackById(careerId)) return;
      if (profileRef.current.careerState.exploredCareerIds.includes(careerId)) return;

      await mergeAndSaveProfile((latest) =>
        latest.careerState.exploredCareerIds.includes(careerId)
          ? latest
          : {
              ...latest,
              careerState: {
                ...latest.careerState,
                exploredCareerIds: [...latest.careerState.exploredCareerIds, careerId],
              },
            }
      );
    },
    [mergeAndSaveProfile]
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

      const req = inFlightRef.current.begin("skill-gaps");
      if (!req.started) return;

      const sourceProfile = profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedAcademicYear = sourceProfile.identity.academicYear;
      const capturedStage = sourceProfile.careerStage;

      setSelectedSkillGapCareerId(careerId);
      setSkillGapLoading(true);
      setSkillGapError(null);

      try {
        const payload = await executeAiFetchJson<SkillGapResponsePayload>(
          "/api/discover/skill-gaps",
          {
            method: "POST",
            body: { profile: sourceProfile, careerId },
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to complete skill-gap diagnostics",
            validatePayload: (raw) => {
              const obj = raw as Partial<SkillGapResponsePayload> | null;
              return obj && obj.report && Array.isArray(obj.report.items)
                ? null
                : "Skill-gap diagnostic response was missing required report data.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("skill-gaps", req.requestId)) return;

        await mergeAndSaveProfile((latest) => {
          const changedMidFlight =
            (latest.profileVersion ?? 1) !== capturedVersion ||
            latest.identity.academicYear !== capturedAcademicYear ||
            latest.careerStage !== capturedStage;
          const generationContext = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                careerId,
                true,
                "Profile changed while skill-gap diagnostic was running."
              )
            : buildGenerationMetadata(latest, careerId, false);

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              skillGapAnalyses: {
                ...latest.discoveryOutputs.skillGapAnalyses,
                [careerId]: {
                  ...payload.report,
                  aiMeta: payload.aiMeta ?? payload.report.aiMeta,
                  generationContext,
                },
              },
            },
          };
        });

        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? `Skill gap diagnostic for "${track.title}" prepared via rule-based fallback (Not AI-generated).`
            : `Skill gap diagnostic updated for "${track.title}".`
        );
      } catch (err) {
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("skill-gaps", req.requestId)) {
          setSkillGapError(
            formatAiActionError(err, "Failed to run skill-gap diagnostic. Please retry.")
          );
        }
      } finally {
        if (inFlightRef.current.finish("skill-gaps", req.requestId)) {
          setSkillGapLoading(false);
        }
      }
    },
    [mergeAndSaveProfile]
  );

  const generateRoadmap = useCallback(
    async (careerId: string) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      const req = inFlightRef.current.begin("roadmap");
      if (!req.started) return;

      const sourceProfile = profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedAcademicYear = sourceProfile.identity.academicYear;
      const capturedStage = sourceProfile.careerStage;

      setSelectedRoadmapCareerId(careerId);
      setRoadmapLoading(true);
      setRoadmapError(null);

      try {
        const payload = await executeAiFetchJson<CareerRoadmapResponse>(
          "/api/roadmap/generate",
          {
            method: "POST",
            body: { profile: sourceProfile, careerId },
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to generate career roadmap",
            validatePayload: (raw) => {
              const obj = raw as Partial<CareerRoadmapResponse> | null;
              return obj && obj.overview && Array.isArray(obj.phases)
                ? null
                : "Career roadmap response was missing required phases or overview.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("roadmap", req.requestId)) return;

        let markedStaleMidFlight = false;

        await mergeAndSaveProfile((latest) => {
          const changedMidFlight =
            (latest.profileVersion ?? 1) !== capturedVersion ||
            latest.identity.academicYear !== capturedAcademicYear ||
            latest.careerStage !== capturedStage;
          markedStaleMidFlight = changedMidFlight;

          const generationContext = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                careerId,
                true,
                "Profile changed while roadmap was generating."
              )
            : buildGenerationMetadata(latest, careerId, false);

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              roadmaps: {
                ...(latest.discoveryOutputs.roadmaps ?? {}),
                [careerId]: {
                  ...payload,
                  generationContext,
                },
              },
            },
          };
        });

        setStatusMessage(
          markedStaleMidFlight
            ? `Roadmap for "${track.title}" finished for an earlier profile version and was marked stale.`
            : payload.aiMeta?.isAiGenerated === false
              ? `Roadmap for "${track.title}" built via rule-based fallback (Not AI-generated).`
              : `Personalized roadmap updated for "${track.title}".`
        );
      } catch (err) {
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("roadmap", req.requestId)) {
          setRoadmapError(formatAiActionError(err, "Failed to generate roadmap. Please retry."));
        }
      } finally {
        if (inFlightRef.current.finish("roadmap", req.requestId)) {
          setRoadmapLoading(false);
        }
      }
    },
    [mergeAndSaveProfile]
  );

  const generateLearningPlan = useCallback(
    async (careerId: string, focusSkillIds: string[] = []) => {
      const track = getCareerTrackById(careerId);
      if (!track) return;

      const req = inFlightRef.current.begin("learn-plan");
      if (!req.started) return;

      const sourceProfile = profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedAcademicYear = sourceProfile.identity.academicYear;
      const capturedStage = sourceProfile.careerStage;

      setSelectedLearnCareerId(careerId);
      setLearningPlanLoading(true);
      setLearningPlanError(null);

      try {
        const payload = await executeAiFetchJson<LearningPlanResponse>(
          "/api/learn/plan",
          {
            method: "POST",
            body: { profile: sourceProfile, careerId, focusSkillIds },
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to generate learning plan",
            validatePayload: (raw) => {
              const obj = raw as Partial<LearningPlanResponse> | null;
              return obj && obj.planSummary && Array.isArray(obj.modules)
                ? null
                : "Learning plan response was missing required modules or summary.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("learn-plan", req.requestId)) return;

        await mergeAndSaveProfile((latest) => {
          const changedMidFlight =
            (latest.profileVersion ?? 1) !== capturedVersion ||
            latest.identity.academicYear !== capturedAcademicYear ||
            latest.careerStage !== capturedStage;
          const generationContext = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                careerId,
                true,
                "Profile changed while learning plan was generating."
              )
            : buildGenerationMetadata(latest, careerId, false);

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              learningPlans: {
                ...(latest.discoveryOutputs.learningPlans ?? {}),
                [careerId]: {
                  ...payload,
                  generationContext,
                },
              },
            },
          };
        });

        setStatusMessage(
          payload.aiMeta?.isAiGenerated === false
            ? `Learning plan for "${track.title}" built via rule-based fallback (Not AI-generated).`
            : `Personalized learning plan updated for "${track.title}".`
        );
      } catch (err) {
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("learn-plan", req.requestId)) {
          setLearningPlanError(
            formatAiActionError(err, "Failed to generate learning plan. Please retry.")
          );
        }
      } finally {
        if (inFlightRef.current.finish("learn-plan", req.requestId)) {
          setLearningPlanLoading(false);
        }
      }
    },
    [mergeAndSaveProfile]
  );

  const sendAgentMessage = useCallback(
    async (message: string): Promise<boolean> => {
      const trimmed = message.trim();
      if (trimmed.length < 3) return false;

      const req = inFlightRef.current.begin("agent");
      if (!req.started) return false;

      const sourceProfile = profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedTargetId = resolveAuthoritativeTargetCareerId(sourceProfile);

      setAgentLoading(true);
      setAgentError(null);
      setLastFailedAgentMessage(null);

      const priorHistory = sourceProfile.discoveryOutputs.agentHistory ?? [];
      const userTurn: CareerAgentTurn = {
        id: `turn_${Date.now()}_u`,
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      try {
        const payload = await executeAiFetchJson<CareerAgentResponse>(
          "/api/agent/respond",
          {
            method: "POST",
            body: {
              profile: sourceProfile,
              message: trimmed,
              history: priorHistory.slice(-6).map((t) => ({ role: t.role, content: t.content })),
            },
            timeoutMs: AI_REQUEST_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to get AI Career Agent response",
            validatePayload: (raw) => {
              const obj = raw as Partial<CareerAgentResponse> | null;
              return obj && obj.directAnswer && Array.isArray(obj.actionSteps)
                ? null
                : "AI Career Agent response was missing required answer or action steps.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("agent", req.requestId)) return false;

        await mergeAndSaveProfile((latest) => {
          const changedMidFlight =
            (latest.profileVersion ?? 1) !== capturedVersion ||
            resolveAuthoritativeTargetCareerId(latest) !== capturedTargetId;
          const generationContext = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                capturedTargetId,
                true,
                "Profile or target career changed while agent reply was generating."
              )
            : buildGenerationMetadata(latest, resolveAuthoritativeTargetCareerId(latest), false);

          const assistantTurn: CareerAgentTurn = {
            id: `turn_${Date.now()}_a`,
            role: "assistant",
            content: payload.directAnswer,
            timestamp: new Date().toISOString(),
            structuredResponse: {
              ...payload,
              generationContext,
            },
          };

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              agentHistory: [
                ...(latest.discoveryOutputs.agentHistory ?? []),
                userTurn,
                assistantTurn,
              ].slice(-20),
            },
          };
        });

        return true;
      } catch (err) {
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("agent", req.requestId)) {
          setLastFailedAgentMessage(trimmed);
          setAgentError(
            formatAiActionError(err, "Failed to reach AI Career Agent. Please retry.")
          );
        }
        return false;
      } finally {
        if (inFlightRef.current.finish("agent", req.requestId)) {
          setAgentLoading(false);
        }
      }
    },
    [mergeAndSaveProfile]
  );

  const clearAgentHistory = useCallback(async () => {
    if (inFlightRef.current.isInFlight("agent")) return;
    await mergeAndSaveProfile((latest) => ({
      ...latest,
      discoveryOutputs: {
        ...latest.discoveryOutputs,
        agentHistory: [],
      },
    }));
    setAgentError(null);
    setLastFailedAgentMessage(null);
  }, [mergeAndSaveProfile]);

  const runMultiAgentAssessment = useCallback(
    async (options?: { allowFallback?: boolean }) => {
      const req = inFlightRef.current.begin("assessment");
      if (!req.started) return;

      const sourceProfile = profileRef.current;
      const capturedVersion = sourceProfile.profileVersion ?? 1;
      const capturedAcademicYear = sourceProfile.identity.academicYear;
      const capturedStage = sourceProfile.careerStage;
      const capturedTargetId = resolveAuthoritativeTargetCareerId(sourceProfile);

      setMultiAgentLoading(true);
      setMultiAgentError(null);
      setMultiAgentAllFailed(false);

      try {
        const runData = await executeAiFetchJson<MultiAgentAssessmentClientRun>(
          "/api/assessment/run",
          {
            method: "POST",
            body: {
              profile: sourceProfile,
              allowFallback: Boolean(options?.allowFallback),
            },
            timeoutMs: MULTI_AGENT_TIMEOUT_MS,
            signal: req.controller.signal,
            fallbackError: "Unable to execute multi-agent AI assessment",
            validatePayload: (raw) => {
              const obj = raw as Partial<MultiAgentAssessmentClientRun> | null;
              return obj && obj.assessmentId && obj.stages
                ? null
                : "Multi-agent assessment response was missing assessment stages.";
            },
          }
        );

        if (!inFlightRef.current.isCurrent("assessment", req.requestId)) return;

        let markedStaleMidFlight = false;

        await mergeAndSaveProfile((latest) => {
          const changedMidFlight =
            (latest.profileVersion ?? 1) !== capturedVersion ||
            latest.identity.academicYear !== capturedAcademicYear ||
            latest.careerStage !== capturedStage ||
            resolveAuthoritativeTargetCareerId(latest) !== capturedTargetId;
          markedStaleMidFlight = changedMidFlight;

          const generationContext = changedMidFlight
            ? buildGenerationMetadata(
                sourceProfile,
                capturedTargetId,
                true,
                "Profile or active target career changed while the 7-agent assessment was running."
              )
            : buildGenerationMetadata(
                latest,
                resolveAuthoritativeTargetCareerId(latest),
                false
              );

          const stampedRun: MultiAgentAssessmentClientRun = {
            ...runData,
            profileVersion: runData.profileVersion ?? capturedVersion,
            targetCareerId: runData.targetCareerId ?? capturedTargetId,
            academicYear: runData.academicYear ?? capturedAcademicYear,
            generationContext,
            consolidatedReport: runData.consolidatedReport
              ? {
                  ...runData.consolidatedReport,
                  profileVersion: runData.consolidatedReport.profileVersion ?? capturedVersion,
                  targetCareerId: runData.consolidatedReport.targetCareerId ?? capturedTargetId,
                  academicYear: runData.consolidatedReport.academicYear ?? capturedAcademicYear,
                }
              : undefined,
          };

          return {
            ...latest,
            discoveryOutputs: {
              ...latest.discoveryOutputs,
              multiAgentAssessment: stampedRun,
            },
          };
        });

        const aiSummary = runData.aiSummary ?? runData.consolidatedReport?.aiSummary;
        if (markedStaleMidFlight) {
          setStatusMessage(
            "7-Agent Assessment completed for an earlier profile version and was marked stale. Re-run to align with your current profile."
          );
        } else if (aiSummary?.completionStatus === "full-ai") {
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
        if (!isAiRequestCancelledError(err) && inFlightRef.current.isCurrent("assessment", req.requestId)) {
          if (err instanceof AiRequestError && err.code === "ALL_AI_PROVIDERS_UNAVAILABLE") {
            setMultiAgentAllFailed(true);
          }
          setMultiAgentError(
            formatAiActionError(err, "Multi-agent AI assessment failed. Please retry.")
          );
        }
      } finally {
        if (inFlightRef.current.finish("assessment", req.requestId)) {
          setMultiAgentLoading(false);
        }
      }
    },
    [mergeAndSaveProfile, refreshAiStatus]
  );

  const resetProfile = useCallback(async () => {
    inFlightRef.current.cancelAll();
    setErrorMessage(null);
    setRecommendationsLoading(false);
    setRecommendationsError(null);
    setComparisonLoading(false);
    setComparisonError(null);
    setSkillGapLoading(false);
    setSkillGapError(null);
    setRoadmapLoading(false);
    setRoadmapError(null);
    setLearningPlanLoading(false);
    setLearningPlanError(null);
    setAgentLoading(false);
    setAgentError(null);
    setLastFailedAgentMessage(null);
    setMultiAgentLoading(false);
    setMultiAgentError(null);
    setMultiAgentAllFailed(false);
    setMultiAgentRun(null);
    await repo.reset();
    const fresh = createDefaultStudentProfile();
    profileRef.current = fresh;
    setProfile(fresh);
    setHasSavedProfile(false);
    setWizardOpen(false);
    syncCareerSelectorsToProfile(fresh);
    setActiveView("overview");
    setStatusMessage("Local profile reset to defaults.");
  }, [repo, syncCareerSelectorsToProfile]);

  const exportProfileJson = useCallback(async () => {
    setErrorMessage(null);
    const json = await repo.exportJson();
    setStatusMessage("Profile JSON prepared for export.");
    return json;
  }, [repo]);

  const importProfileJson = useCallback(
    async (rawJson: string) => {
      setErrorMessage(null);
      inFlightRef.current.cancelAll();
      const imported = await repo.importJson(rawJson);
      profileRef.current = imported;
      setProfile(imported);
      setMultiAgentRun(imported.discoveryOutputs.multiAgentAssessment ?? null);
      setHasSavedProfile(true);
      setWizardOpen(!imported.moduleProgress.discoverCompleted);
      syncCareerSelectorsToProfile(imported);
      setStatusMessage("Profile JSON imported.");
      return imported;
    },
    [repo, syncCareerSelectorsToProfile]
  );

  const authoritativeTarget = useMemo(
    () => resolveAuthoritativeTargetCareer(profile),
    [profile]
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
      setTargetCareer,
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
      lastFailedAgentMessage,
      sendAgentMessage,
      clearAgentHistory,
      cancelAiRequest,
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
      authoritativeTargetCareerId: authoritativeTarget.careerId,
      authoritativeTargetCareerTitle: authoritativeTarget.track.title,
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
      setTargetCareer,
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
      lastFailedAgentMessage,
      sendAgentMessage,
      clearAgentHistory,
      cancelAiRequest,
      aiStatus,
      aiStatusLoading,
      refreshAiStatus,
      multiAgentRun,
      multiAgentLoading,
      multiAgentError,
      multiAgentAllFailed,
      runMultiAgentAssessment,
      targetCareerTitle,
      authoritativeTarget,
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
