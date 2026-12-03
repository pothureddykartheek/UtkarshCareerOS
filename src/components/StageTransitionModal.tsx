import { useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  GraduationCap,
  History,
  Layers,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import {
  CAREER_STAGE_LABELS,
  type CareerStage,
} from "../domain/types.ts";
import { transitionProfileToNewStage } from "../domain/onboardingValidation.ts";

export interface StageTransitionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STAGES_INFO: {
  stage: CareerStage;
  title: string;
  badge: string;
  description: string;
}[] = [
  {
    stage: "class-10",
    title: "After Class 10",
    badge: "Secondary School",
    description: "Stream selection (MPC, BiPC, MEC, CEC, Diploma), foundational strengths, and early subject guidance.",
  },
  {
    stage: "class-12",
    title: "Intermediate / Class 12",
    badge: "Junior College",
    description: "Entrance exams (JEE, NEET, CUET, CETs), college shortlisting, and undergraduate admissions roadmap.",
  },
  {
    stage: "undergraduate",
    title: "Undergraduate",
    badge: "College / University",
    description: "Engineering & computing degree, DSA preparation, practical projects, hackathons, and placement readiness.",
  },
  {
    stage: "post-graduate",
    title: "After Graduation",
    badge: "Degree Complete",
    description: "Full-time job search, ATS resume audits, technical interview drills, and competitive/higher exams (GATE/CAT).",
  },
  {
    stage: "working-professional",
    title: "Working Professionals",
    badge: "Employed / Industry",
    description: "Career switches, closing senior skill deltas, distributed system architecture, and promotion roadmaps.",
  },
];

export function StageTransitionModal({ isOpen, onClose }: StageTransitionModalProps) {
  const { profile, saveProfile } = useCareerOS();

  const currentStage = profile.careerStage || "undergraduate";
  const [selectedStage, setSelectedStage] = useState<CareerStage>(currentStage);
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  if (!isOpen) return null;

  async function handleConfirmTransition() {
    if (selectedStage === currentStage) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      const updated = transitionProfileToNewStage(profile, selectedStage);
      await saveProfile(updated);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const history = profile.stageHistory ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#3B82F6]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Stage Progression & Lifecycle</span>
            </div>
            <h2 className="text-xl font-bold text-white">Career Stage Management</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stage transition modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Stage Indicator */}
        <div className="p-4 rounded-xl border border-slate-800 bg-[#0B1221] flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-mono text-slate-400">Current Active Stage</span>
            <div className="text-base font-bold text-white">
              {CAREER_STAGE_LABELS[currentStage]}
            </div>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="text-xs text-[#3B82F6] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>{showHistory ? "Hide History" : `View Transitions (${history.length})`}</span>
            </button>
          )}
        </div>

        {/* History Dropdown / Drawer */}
        {showHistory && history.length > 0 && (
          <div className="p-4 rounded-xl border border-slate-800 bg-[#080E1A] space-y-2">
            <div className="text-xs font-semibold text-slate-300">Stage Transition History</div>
            <div className="space-y-2 text-xs text-slate-400">
              {history.map((h, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800/80">
                  <span className="font-medium text-slate-200">{CAREER_STAGE_LABELS[h.stage]}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(h.transitionedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stage Selection Cards */}
        <div className="space-y-3">
          <label className="text-xs font-medium text-slate-300">Select Target Stage to Switch or Progress To:</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STAGES_INFO.map((item) => {
              const isSelected = selectedStage === item.stage;
              const isCurrent = currentStage === item.stage;
              return (
                <button
                  key={item.stage}
                  type="button"
                  onClick={() => setSelectedStage(item.stage)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? "border-[#3B82F6] bg-[#3B82F6]/10 shadow-lg"
                      : "border-slate-800 bg-[#0B1221] hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">{item.title}</span>
                    {isCurrent && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                  <div className="text-[10px] font-mono text-[#3B82F6] pt-1">
                    {item.badge}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Data Preservation Guarantee Banner */}
        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-xs text-emerald-300 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold text-emerald-200">Zero Data Loss Guarantee:</span> Switching stages preserves your target career, shortlisted paths, completed milestones, actions, and projects. Historical stage data is safely archived in your profile history.
          </p>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmTransition}
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-600 disabled:opacity-50 text-xs font-semibold text-white transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <span>{selectedStage === currentStage ? "Keep Current Stage" : "Confirm Stage Transition"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
