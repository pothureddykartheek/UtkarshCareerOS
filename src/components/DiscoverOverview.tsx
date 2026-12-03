import { useState } from "react";
import { ArrowRight, Layers, Pencil, Sparkles } from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { CAREER_STAGE_LABELS } from "../domain/types.ts";
import { Class10Dashboard } from "./stageDashboards/Class10Dashboard.tsx";
import { Class12Dashboard } from "./stageDashboards/Class12Dashboard.tsx";
import { UndergraduateDashboard } from "./stageDashboards/UndergraduateDashboard.tsx";
import { PostGraduateDashboard } from "./stageDashboards/PostGraduateDashboard.tsx";
import { WorkingProfessionalDashboard } from "./stageDashboards/WorkingProfessionalDashboard.tsx";
import { StageTransitionModal } from "./StageTransitionModal.tsx";

export function DiscoverOverview() {
  const { profile, openProfileEditor } = useCareerOS();

  const [transitionModalOpen, setTransitionModalOpen] = useState(false);
  const currentStage = profile.careerStage || "undergraduate";

  return (
    <div className="space-y-6">
      {/* Universal Stage Switcher & Context Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1221] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center text-[#3B82F6] shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono uppercase text-slate-400">Current Stage</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </div>
            <div className="text-sm font-bold text-white">
              {CAREER_STAGE_LABELS[currentStage]}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTransitionModalOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#111B2E] hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>Progress / Change Stage</span>
          </button>

          <button
            type="button"
            onClick={openProfileEditor}
            className="px-3 py-1.5 rounded-lg border border-slate-800 bg-[#111B2E] hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5 text-slate-400" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Stage-Adaptive Dashboard Views */}
      {currentStage === "class-10" && <Class10Dashboard />}
      {currentStage === "class-12" && <Class12Dashboard />}
      {currentStage === "undergraduate" && <UndergraduateDashboard />}
      {currentStage === "post-graduate" && <PostGraduateDashboard />}
      {currentStage === "working-professional" && <WorkingProfessionalDashboard />}

      {/* Stage Transition Modal */}
      <StageTransitionModal
        isOpen={transitionModalOpen}
        onClose={() => setTransitionModalOpen(false)}
      />
    </div>
  );
}
