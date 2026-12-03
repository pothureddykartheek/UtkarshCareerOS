import { ArrowRight, Compass, Pencil } from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";

export function DiscoverWelcomeCard() {
  const { startOnboarding, catalogCount } = useCareerOS();

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-2 text-xs font-medium text-[#8B5CF6]">
          <Compass className="w-4 h-4" />
          <span>Module 1 · Discover</span>
        </div>

        <div className="max-w-2xl space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Find Your Direction Without Guesswork
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            CareerOS Discover helps you translate your favorite subjects, natural interests, and
            current starting skills into clear career options across {catalogCount} technology,
            product, and design paths.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-1.5">
            <div className="text-xs font-mono text-[#3B82F6]">01 · Profile Intake</div>
            <div className="text-sm font-semibold text-white">4-Step Student Baseline</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Capture your degree context, favorite subjects, honest skill comfort, and 12-month goal.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-1.5">
            <div className="text-xs font-mono text-[#8B5CF6]">02 · Career Matching</div>
            <div className="text-sm font-semibold text-white">Transparent Fit Rationale</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Upcoming Gemini matching explains why specific engineering, AI, or design paths fit you.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-1.5">
            <div className="text-xs font-mono text-emerald-400">03 · Shared Ecosystem</div>
            <div className="text-sm font-semibold text-white">One Profile Across Modules</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your saved profile, shortlist, and target career persist locally and power future modules.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={startOnboarding}
            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
          >
            <span>Start 4-Step Discovery</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}

export function CompletedProfileSummary() {
  const { profile, openProfileEditor, targetCareerTitle } = useCareerOS();

  const comfortableSkills = profile.currentSkills.filter((s) => s.proficiency === "intermediate");
  const learningSkills = profile.currentSkills.filter((s) => s.proficiency === "beginner");

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-emerald-400 font-medium">Profile Complete</span>
              <span aria-hidden="true">·</span>
              <span>{profile.identity.degreeProgram}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.identity.academicYear}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {profile.identity.weeklyHoursAvailable} hrs/wk
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back, {profile.identity.fullName}
            </h1>
            <p className="text-sm text-slate-400">{profile.identity.branch}</p>
          </div>

          <button
            type="button"
            onClick={openProfileEditor}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-[#17233B] text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
          >
            <Pencil className="w-4 h-4 text-[#3B82F6]" />
            <span>Edit Profile</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2">
            <div className="text-xs text-slate-400">Subjects &amp; Activities</div>
            <div className="text-sm font-medium text-white">
              {profile.discoveryTraits.favoriteSubjects.join(" · ")}
            </div>
            <div className="text-xs text-slate-400 leading-relaxed">
              {profile.discoveryTraits.naturalActivities.join(" · ")}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2">
            <div className="text-xs text-slate-400">Skills Baseline</div>
            <div className="text-sm font-mono tabular-nums text-white">
              {comfortableSkills.length} Comfortable · {learningSkills.length} Learning
            </div>
            <div className="text-xs text-slate-400 leading-relaxed">
              {comfortableSkills.length > 0
                ? `Strongest: ${comfortableSkills.map((s) => s.name).join(", ")}`
                : learningSkills.length > 0
                  ? `Exploring: ${learningSkills.map((s) => s.name).join(", ")}`
                  : "Starting fresh from fundamentals"}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2">
            <div className="text-xs text-slate-400">12-Month Goal &amp; Career State</div>
            <div className="text-sm font-medium text-white">
              {profile.discoveryTraits.twelveMonthGoal}
            </div>
            <div className="text-xs text-[#8B5CF6] font-mono tabular-nums">
              Target: {targetCareerTitle ?? "Pending Milestone 5"} · Shortlist:{" "}
              {profile.careerState.shortlistedCareerIds.length}/3
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800/90 bg-[#080E1A] px-4 py-3 text-sm text-slate-300">
          Your shared student profile is saved locally and ready. Personalized Gemini career
          recommendations will appear here in Milestone 5 without re-entering your profile.
        </div>
      </section>
    </div>
  );
}
