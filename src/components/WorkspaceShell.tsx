import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Bot,
  Briefcase,
  Columns3,
  Compass,
  Download,
  FolderKanban,
  GraduationCap,
  Landmark,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Menu,
  RotateCcw,
  Sparkles,
  Sun,
  Moon,
  Target,
  UserCheck,
  X,
} from "lucide-react";
import {
  DISCOVER_NAV_ITEMS,
  UPCOMING_MODULES,
  useCareerOS,
  type DiscoverSubView,
  type WorkspaceView,
} from "../context/CareerOSContext.tsx";
import { CAREER_STAGE_LABELS, type FutureModuleId } from "../domain/types.ts";

const DISCOVER_ICONS: Record<DiscoverSubView, typeof Compass> = {
  overview: Compass,
  explore: LayoutGrid,
  compare: Columns3,
  "skill-gaps": Target,
};

const UPCOMING_ICONS: Record<FutureModuleId | "intelligence", typeof MapIcon> = {
  intelligence: Activity,
  roadmap: MapIcon,
  learn: GraduationCap,
  build: FolderKanban,
  opportunities: Sparkles,
  identity: UserCheck,
  jobs: Briefcase,
  agent: Bot,
  government: Landmark,
};

export interface WorkspaceShellProps {
  children: ReactNode;
}

export function WorkspaceShell({ children }: WorkspaceShellProps) {
  const {
    profile,
    hasSavedProfile,
    activeView,
    setActiveView,
    wizardOpen,
    startOnboarding,
    openProfileEditor,
    closeProfileEditor,
    targetCareerTitle,
    exportProfileJson,
    resetProfile,
    statusMessage,
    errorMessage,
    clearFeedback,
    theme,
    toggleTheme,
  } = useCareerOS();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const discoverItem = DISCOVER_NAV_ITEMS.find((item) => item.id === activeView);
  const activeEcosystemItem = UPCOMING_MODULES.find((mod) => mod.viewId === activeView);
  const breadcrumbSection = activeEcosystemItem ? "Ecosystem" : "Discover";
  const breadcrumbTitle =
    discoverItem?.breadcrumbTitle ?? activeEcosystemItem?.label ?? DISCOVER_NAV_ITEMS[0].breadcrumbTitle;

  async function handleExportProfile() {
    const json = await exportProfileJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `careeros-profile-${profile.id}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleConfirmReset() {
    await resetProfile();
    setConfirmReset(false);
  }

  function handleSelectView(viewId: WorkspaceView) {
    setActiveView(viewId);
    setMobileMenuOpen(false);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B1221] text-slate-200 select-none">
      <div className="flex flex-col gap-6 p-4">
        <div className="flex items-center justify-between px-2 pt-1">
          <div className="min-w-0">
            <span className="block font-[var(--font-display)] text-base font-bold tracking-tight text-white whitespace-nowrap">
              UTKARSH <span className="text-[#C9A45C] text-xs font-mono">CareerOS</span>
            </span>
            <span className="block text-[11px] text-slate-400 truncate">
              Discover Your Potential. Design Your Future.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation drawer"
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 focus-visible:outline-2 focus-visible:outline-[#3B82F6] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Module 1 Discover navigation" className="space-y-1.5">
          <div className="px-2 pb-1 text-xs font-medium text-slate-400">
            Module 1 · Discover
          </div>
          {DISCOVER_NAV_ITEMS.map((item) => {
            const Icon = DISCOVER_ICONS[item.id];
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                  isActive
                    ? "bg-[#3B82F6]/15 text-white border border-[#3B82F6]/35"
                    : "text-slate-300 border border-transparent hover:bg-slate-800/60 hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-[#3B82F6]" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 pt-5 space-y-1.5">
          <div className="px-2 pb-1 text-xs font-medium text-slate-500">
            Ecosystem Modules
          </div>
          <ul aria-label="CareerOS ecosystem modules" className="space-y-1">
            {UPCOMING_MODULES.map((mod) => {
              const Icon = UPCOMING_ICONS[mod.id];
              if (mod.interactive && mod.viewId) {
                const isActive = activeView === mod.viewId;
                return (
                  <li key={mod.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectView(mod.viewId!)}
                      aria-current={isActive ? "page" : undefined}
                      className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                        isActive
                          ? "bg-[#3B82F6]/15 text-white border border-[#3B82F6]/35"
                          : "text-slate-300 border border-transparent hover:bg-slate-800/60 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? "text-[#3B82F6]" : "text-slate-400"
                          }`}
                        />
                        <span className="truncate">{mod.label}</span>
                      </span>
                    </button>
                  </li>
                );
              }
              return (
                <li key={mod.id}>
                  <div
                    aria-disabled="true"
                    className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-slate-500 opacity-75 pointer-events-none"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0 text-slate-600" />
                      <span className="truncate">{mod.label}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                      <Lock className="w-3 h-3 text-slate-600" aria-hidden="true" />
                      <span>{mod.statusLabel}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 p-4 space-y-3 bg-[#0B1221]">
        <div className="rounded-lg border border-slate-800/90 bg-[#111B2E] p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white truncate">
              {profile.identity.fullName.trim() || "First-Year Explorer"}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
              {profile.careerState.shortlistedCareerIds.length}/3
            </span>
          </div>
          <div className="text-xs text-slate-400 truncate">
            {profile.identity.degreeProgram} · {profile.identity.academicYear}
          </div>
          <div className="text-xs text-[#8B5CF6] truncate">
            {targetCareerTitle ?? (hasSavedProfile ? "Profile saved" : "Draft profile")}
          </div>
          <div className="pt-0.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#60A5FA]">
              {CAREER_STAGE_LABELS[profile.careerStage || "undergraduate"]}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportProfile}
            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 bg-[#111B2E] hover:bg-[#17233B] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Export</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-800 bg-[#111B2E] hover:bg-[#17233B] text-xs font-medium text-slate-300 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirmReset}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-rose-400"
            >
              Confirm Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen ${theme === "dark" ? "bg-[#101B2B] text-slate-100" : "bg-[#F4F7FA] text-[#172033]"} flex`}>
      {/* Desktop fixed 256px sidebar */}
      <aside
        aria-label="Workspace sidebar"
        className="hidden lg:block w-64 shrink-0 border-r border-slate-800/80 sticky top-0 h-screen overflow-y-auto"
      >
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile workspace navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-slate-800 overflow-y-auto shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-800/80 bg-[#080E1A]/95 backdrop-blur-sm px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-800 bg-[#111B2E] text-slate-200 hover:bg-[#17233B] focus-visible:outline-2 focus-visible:outline-[#3B82F6] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 whitespace-nowrap">{breadcrumbSection}</span>
              <span className="text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-white truncate">
                {breadcrumbTitle}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-[#C9A45C]" /> : <Moon className="w-4 h-4 text-[#101B2B]" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (wizardOpen) {
                  closeProfileEditor();
                } else if (profile.moduleProgress.discoverCompleted) {
                  openProfileEditor();
                } else {
                  startOnboarding();
                }
              }}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#176B50] hover:bg-emerald-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <span>
                {wizardOpen
                  ? "Exit Editor"
                  : profile.moduleProgress.discoverCompleted
                    ? "Edit Profile"
                    : hasSavedProfile
                      ? "Resume Onboarding"
                      : "Start Discovery"}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl w-full mx-auto space-y-6">
          {(statusMessage || errorMessage) && (
            <div
              role={errorMessage ? "alert" : "status"}
              className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-4 text-sm ${
                errorMessage
                  ? "border-rose-500/35 bg-rose-950/35 text-rose-200"
                  : "border-blue-500/30 bg-[#111B2E] text-slate-200"
              }`}
            >
              <span>{errorMessage ?? statusMessage}</span>
              <button
                type="button"
                onClick={clearFeedback}
                className="text-xs text-slate-400 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
