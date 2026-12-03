import { useCareerOS } from "../context/CareerOSContext.tsx";
import { OnboardingWizard } from "./OnboardingWizard.tsx";
import { DiscoverWelcomeCard } from "./DiscoverWelcomeAndSummary.tsx";
import { DiscoverOverview } from "./DiscoverOverview.tsx";
import { ExploreCatalog } from "./ExploreCatalog.tsx";
import { ComparePaths } from "./ComparePaths.tsx";
import { SkillGapsView } from "./SkillGapsView.tsx";
import { CareerIntelligenceView } from "./CareerIntelligenceView.tsx";
import { RoadmapView } from "./RoadmapView.tsx";
import { LearnUpskillView } from "./LearnUpskillView.tsx";
import { BuildView } from "./BuildView.tsx";
import { OpportunitiesView } from "./OpportunitiesView.tsx";
import { ProfessionalIdentityView } from "./ProfessionalIdentityView.tsx";
import { JobsView } from "./JobsView.tsx";
import { CareerAgentView } from "./CareerAgentView.tsx";

export function DiscoverViewFrame() {
  const { profile, isHydrated, activeView, wizardOpen } = useCareerOS();

  if (!isHydrated) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 animate-pulse space-y-4">
        <div className="h-6 w-64 bg-slate-800 rounded" />
        <div className="h-4 w-full max-w-xl bg-slate-800/70 rounded" />
      </div>
    );
  }

  if (activeView === "explore") {
    return <ExploreCatalog />;
  }

  if (activeView === "compare") {
    return <ComparePaths />;
  }

  if (activeView === "skill-gaps") {
    return <SkillGapsView />;
  }

  if (activeView === "intelligence") {
    return <CareerIntelligenceView />;
  }

  if (activeView === "roadmap") {
    return <RoadmapView />;
  }

  if (activeView === "learn") {
    return <LearnUpskillView />;
  }

  if (activeView === "build") {
    return <BuildView />;
  }

  if (activeView === "opportunities") {
    return <OpportunitiesView />;
  }

  if (activeView === "identity") {
    return <ProfessionalIdentityView />;
  }

  if (activeView === "jobs") {
    return <JobsView />;
  }

  if (activeView === "agent") {
    return <CareerAgentView />;
  }

  if (wizardOpen) {
    return <OnboardingWizard />;
  }

  if (!profile.moduleProgress.discoverCompleted) {
    return <DiscoverWelcomeCard />;
  }

  return <DiscoverOverview />;
}
