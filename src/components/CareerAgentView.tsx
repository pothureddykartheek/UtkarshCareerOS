import { useState, type FormEvent } from "react";
import { AlertTriangle, Bot, RefreshCw, Send, Trash2, X } from "lucide-react";
import { getCareerTrackById } from "../data/careerCatalog.ts";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";
import { AiProvenanceBanner, CuratedResourceList } from "./AiProvenanceBanner.tsx";

const STARTER_QUESTIONS = [
  "What starter project should I build first given my weekly study hours?",
  "Which curated learning resources and hackathons fit my top career track?",
  "How should I sequence my next 4 weeks to become internship-ready?",
];

export function CareerAgentView() {
  const {
    profile,
    authoritativeTargetCareerTitle,
    agentLoading,
    agentError,
    lastFailedAgentMessage,
    sendAgentMessage,
    clearAgentHistory,
    cancelAiRequest,
    startOnboarding,
  } = useCareerOS();

  const [input, setInput] = useState("");
  const history = profile.discoveryOutputs.agentHistory ?? [];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!input.trim() || agentLoading) return;
    const msg = input.trim();
    const succeeded = await sendAgentMessage(msg);
    if (succeeded) {
      setInput("");
    }
  }

  if (!profile.moduleProgress.discoverCompleted) {
    return (
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-8 sm:p-10 space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-[#8B5CF6]">
          <Bot className="w-4 h-4" />
          <span>Module 8 · AI Career Agent</span>
        </div>
        <h1 className="text-2xl font-bold text-white">
          Complete Your Baseline Profile First
        </h1>
        <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
          The AI Career Agent uses your shared student profile, target career, skill comfort
          ratings, and curated resource catalog to provide grounded guidance.
        </p>
        <button
          type="button"
          onClick={startOnboarding}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-sm font-medium text-white cursor-pointer"
        >
          Start 4-Step Discovery
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#8B5CF6]">
              <Bot className="w-4 h-4" />
              <span>AI Career Agent · Grounded Structured Advisor</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Ask CareerOS About Your Path
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Grounded in <span className="text-slate-200 font-medium">{formatAcademicYearLabel(profile.identity.academicYear)}</span> ·{" "}
              Active target <span className="text-slate-200 font-medium">{authoritativeTargetCareerTitle}</span> ·{" "}
              {profile.identity.weeklyHoursAvailable} hrs/wk. Every reply resolves resources exclusively from the CareerOS curated catalog.
            </p>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              disabled={agentLoading}
              onClick={() => clearAgentHistory()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#080E1A] hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Thread</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {STARTER_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={agentLoading}
              onClick={() => {
                void sendAgentMessage(q);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-800 bg-[#080E1A] hover:border-[#3B82F6]/60 text-xs text-slate-300 hover:text-white transition-colors text-left cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      {agentError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{agentError}</span>
          </div>
          {lastFailedAgentMessage && (
            <button
              type="button"
              disabled={agentLoading}
              onClick={() => {
                void sendAgentMessage(lastFailedAgentMessage);
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-medium text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {agentLoading && (
        <div
          aria-label="AI Career Agent thinking"
          className="rounded-xl border border-[#3B82F6]/35 bg-[#111B2E] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200"
        >
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 text-[#3B82F6] animate-spin shrink-0" />
            <span>Consulting AI Career Agent and resolving curated resources...</span>
          </div>
          <button
            type="button"
            onClick={() => cancelAiRequest("agent")}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md border border-slate-700 bg-[#080E1A] hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        </div>
      )}

      {/* Conversation History */}
      {history.length > 0 && (
        <section aria-label="Career Agent responses" className="space-y-4">
          {history.map((turn) => {
            if (turn.role === "user") {
              return (
                <div
                  key={turn.id}
                  className="rounded-xl border border-[#3B82F6]/30 bg-[#111B2E] p-4 sm:p-5 text-sm text-white"
                >
                  <div className="text-[11px] font-mono text-[#3B82F6] mb-1">You</div>
                  <p>{turn.content}</p>
                </div>
              );
            }

            const resp = turn.structuredResponse;
            return (
              <article
                key={turn.id}
                className="rounded-xl border border-slate-800 bg-[#111B2E] p-5 sm:p-6 space-y-4"
              >
                {resp && <AiProvenanceBanner aiMeta={resp.aiMeta} />}

                <div className="space-y-2">
                  <div className="text-xs font-mono text-[#8B5CF6]">
                    {resp?.replySummary ?? "CareerOS Advisor"}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {resp?.directAnswer ?? turn.content}
                  </p>
                </div>

                {resp && resp.actionSteps.length > 0 && (
                  <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-4 space-y-2">
                    <div className="text-xs font-semibold text-emerald-400">
                      Concrete Action Steps
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {resp.actionSteps.map((step, i) => (
                        <li key={i}>• {step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {resp && resp.referencedCareerIds.length > 0 && (
                  <div className="text-xs text-slate-400">
                    <span className="text-slate-300 font-medium">Referenced Tracks: </span>
                    <span>
                      {resp.referencedCareerIds
                        .map((id) => getCareerTrackById(id)?.title ?? id)
                        .join(" · ")}
                    </span>
                  </div>
                )}

                {resp && (
                  <CuratedResourceList
                    title="Recommended Curated Resources & Opportunities"
                    resources={[...resp.resolvedResources, ...resp.resolvedOpportunities]}
                    noVerifiedMatch={resp.noVerifiedMatch}
                    noMatchNotice={resp.noMatchNotice}
                  />
                )}

                {resp?.groundingNote && (
                  <p className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-3">
                    {resp.groundingNote}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Question Input Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-800 bg-[#111B2E] p-4 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about projects, skills, roadmaps, or student opportunities..."
          aria-label="Ask AI Career Agent"
          maxLength={1000}
          className="flex-1 min-h-[44px] rounded-lg border border-slate-700 bg-[#080E1A] px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none"
        />
        <button
          type="submit"
          disabled={agentLoading || input.trim().length < 3}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white whitespace-nowrap cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>{agentLoading ? "Thinking..." : "Ask Agent"}</span>
        </button>
      </form>
    </div>
  );
}
