import { useState } from "react";
import { UserCheck, FileText, Sparkles, Linkedin, MessageSquare, CheckCircle2, ArrowRight } from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { getCareerTrackById } from "../data/careerCatalog.ts";

export function ProfessionalIdentityView() {
  const { profile, saveProfile, targetCareerTitle } = useCareerOS();

  const identityData = profile.discoveryOutputs.professionalIdentity || {
    resumeSummary: `${profile.identity.degreeProgram} student specializing in ${profile.identity.branch} with hands-on project experience and strong foundational logic.`,
    coreSkills: profile.currentSkills.filter((s) => s.proficiency !== "none").map((s) => s.name),
    linkedInHeadline: `Aspiring ${targetCareerTitle || "Software Engineer & Technologist"} | ${profile.identity.degreeProgram} @ ${profile.identity.academicYear}`,
    interviewNotes: "Practice structured STAR format for behavioral questions and algorithm complexity analysis.",
  };

  const [summary, setSummary] = useState(identityData.resumeSummary);
  const [headline, setHeadline] = useState(identityData.linkedInHeadline);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const targetTrack = getCareerTrackById(profile.careerState.targetCareerId);

  async function handleSaveIdentity(e: React.FormEvent) {
    e.preventDefault();
    const nextProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        professionalIdentity: {
          ...identityData,
          resumeSummary: summary,
          linkedInHeadline: headline,
        },
      },
    };
    await saveProfile(nextProfile);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  }

  const sampleInterviewQuestions = targetTrack
    ? [
        `Explain a challenging technical problem you solved while building a ${targetTrack.title} project.`,
        `How do you stay updated with industry standards and emerging frameworks in ${targetTrack.sector || "your domain"}?`,
        `Describe a time you collaborated in a cross-functional team under a tight deadline.`,
      ]
    : [
        "Tell me about your background, technical interests, and career goals.",
        "How do you approach debugging complex system failures or logical bottlenecks?",
        "Where do you see your professional contribution in the next 3 years?",
      ];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30">
            Module 6
          </span>
          <span className="text-xs text-slate-400">Resume, LinkedIn & Interview Prep</span>
        </div>
        <h1 className="text-2xl font-bold text-white mt-1">Professional Identity & Branding</h1>
        <p className="text-sm text-slate-400">
          Optimize your resume summary, LinkedIn headline, and interview readiness with AI-powered guidance.
        </p>
      </div>

      {savedSuccess && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 flex items-center gap-3 text-emerald-200 text-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Professional identity profile updated successfully!</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Structured Resume & LinkedIn Builder */}
        <form onSubmit={handleSaveIdentity} className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4 shadow-xl">
          <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
            <FileText className="w-5 h-5 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-white">Structured Resume & Branding Editor</h2>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Resume Executive Summary</label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080E1A] p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">LinkedIn Profile Headline</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-300">Core Active Skills</span>
            <div className="flex flex-wrap gap-1.5">
              {profile.currentSkills
                .filter((s) => s.proficiency !== "none")
                .map((skill) => (
                  <span
                    key={skill.skillId}
                    className="px-2.5 py-1 rounded-md text-xs font-mono bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30"
                  >
                    {skill.name} ({skill.proficiency})
                  </span>
                ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            Save Professional Identity
          </button>
        </form>

        {/* AI Resume Feedback & Optimization */}
        <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4 shadow-xl">
          <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
            <Sparkles className="w-5 h-5 text-[#8B5CF6]" />
            <h2 className="text-sm font-semibold text-white">AI Resume & Profile Audit</h2>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="p-3 rounded-lg border border-slate-800 bg-[#080E1A] space-y-1">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Action Verbs & Impact Metrics
              </span>
              <p className="text-slate-400">
                Ensure every bullet point in your project experience starts with strong action verbs (e.g., Architected, Optimized, Deployed) and includes quantified outcomes.
              </p>
            </div>

            <div className="p-3 rounded-lg border border-slate-800 bg-[#080E1A] space-y-1">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Linkedin className="w-3.5 h-3.5 text-[#3B82F6]" />
                LinkedIn SEO & Keywords
              </span>
              <p className="text-slate-400">
                Incorporate target job titles and core technology stacks in your LinkedIn About section to increase recruiter discovery by up to 3x.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Mock Interview Questions & Prep */}
      <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
          <MessageSquare className="w-5 h-5 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">
            Mock Interview Prep ({targetTrack ? targetTrack.title : "General Technical & Behavioral"})
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          Practice responding to these high-frequency interview prompts using the STAR (Situation, Task, Action, Result) methodology.
        </p>

        <div className="space-y-3">
          {sampleInterviewQuestions.map((q, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-slate-800 bg-[#080E1A] space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8B5CF6]">
                <span>Question #{idx + 1}</span>
              </div>
              <p className="text-sm font-medium text-white">{q}</p>
              <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400 flex items-center gap-1">
                <ArrowRight className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Tip: Structure your response with a clear technical architecture overview and quantifiable result.</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
