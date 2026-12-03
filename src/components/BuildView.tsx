import { useState } from "react";
import { FolderKanban, Plus, ExternalLink, CheckCircle2, GitBranch, Github, Trash2, Edit3 } from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { getCareerTrackById } from "../data/careerCatalog.ts";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";
import type { ProjectItem } from "../domain/types.ts";

export function BuildView() {
  const {
    profile,
    saveProfile,
    authoritativeTargetCareerId,
    authoritativeTargetCareerTitle,
  } = useCareerOS();

  const projects = profile.discoveryOutputs.projects || [];
  const targetTrack = getCareerTrackById(authoritativeTargetCareerId);
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);

  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newTechs, setNewTechs] = useState("");
  const [newGithub, setNewGithub] = useState("");

  const suggestedProjects = targetTrack?.firstYearProjects || [
    "End-to-end full-stack web application with secure authentication",
    "Data analysis dashboard with automated visualizations",
    "Open-source tool contribution and documentation",
  ];

  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const techs = newTechs
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const newItem: ProjectItem = {
      id: `proj_${Date.now().toString(36)}`,
      title: newTitle.trim(),
      description: newDesc.trim() || "Built to demonstrate practical competency for career readiness.",
      technologies: techs.length > 0 ? techs : ["React", "TypeScript", "Tailwind"],
      githubUrl: newGithub.trim(),
      status: "in-progress",
      milestones: [
        { id: "m1", title: "Architecture design and repository setup", done: true },
        { id: "m2", title: "Core feature implementation", done: false },
        { id: "m3", title: "Testing, documentation, and showcase video", done: false },
      ],
    };

    const updatedProjects = [newItem, ...projects];
    const nextProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        projects: updatedProjects,
      },
    };

    await saveProfile(nextProfile);
    setNewTitle("");
    setNewDesc("");
    setNewTechs("");
    setNewGithub("");
    setIsAdding(false);
  }

  async function handleToggleMilestone(projectId: string, milestoneId: string) {
    const updatedProjects = projects.map((p) => {
      if (p.id !== projectId) return p;
      const nextMilestones = p.milestones.map((m) =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      );
      const allDone = nextMilestones.every((m) => m.done);
      return {
        ...p,
        milestones: nextMilestones,
        status: allDone ? ("completed" as const) : p.status,
      };
    });

    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        projects: updatedProjects,
      },
    });
  }

  async function handleUpdateStatus(projectId: string, status: ProjectItem["status"]) {
    const updatedProjects = projects.map((p) => (p.id === projectId ? { ...p, status } : p));
    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        projects: updatedProjects,
      },
    });
  }

  async function handleDeleteProject(projectId: string) {
    const updatedProjects = projects.filter((p) => p.id !== projectId);
    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        projects: updatedProjects,
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30">
              Module 4
            </span>
            <span className="text-xs text-slate-400">Practical Portfolio & Showcase</span>
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">Build & Showcase</h1>
          <p className="text-sm text-slate-400">
            Tailored project portfolio ideas for{" "}
            <span className="text-slate-200 font-medium">{authoritativeTargetCareerTitle}</span> ·{" "}
            <span className="text-slate-200 font-medium">{academicYearLabel}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-white text-sm font-medium transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAdding ? "Cancel" : "Add Custom Project"}</span>
        </button>
      </div>

      {/* Suggested Projects from Target Track */}
      {targetTrack && suggestedProjects.length > 0 && (
        <div className="rounded-xl border border-slate-800/90 bg-[#111B2E] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-white">
              Recommended Portfolio Projects for {targetTrack.title}
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            These projects address core skill gaps and demonstrate hands-on competence to recruiters.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            {suggestedProjects.map((idea, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg border border-slate-800/85 bg-[#080E1A] space-y-2 flex flex-col justify-between"
              >
                <div>
                  <span className="text-[10px] font-mono text-[#8B5CF6] uppercase">Idea #{idx + 1}</span>
                  <p className="text-xs text-slate-200 font-medium mt-1">{idea}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const newItem: ProjectItem = {
                      id: `proj_${Date.now().toString(36)}_${idx}`,
                      title: idea,
                      description: `Recommended project inspired by ${targetTrack.title} competencies.`,
                      technologies: targetTrack.coreSkills.slice(0, 3).map((s) => s.name),
                      githubUrl: "https://github.com/",
                      status: "planning",
                      milestones: [
                        { id: "m1", title: "Architecture and repo setup", done: false },
                        { id: "m2", title: "Implementation and testing", done: false },
                      ],
                    };
                    await saveProfile({
                      ...profile,
                      updatedAt: new Date().toISOString(),
                      discoveryOutputs: {
                        ...profile.discoveryOutputs,
                        projects: [newItem, ...projects],
                      },
                    });
                  }}
                  className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>Adopt Project Idea</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Project Form */}
      {isAdding && (
        <form onSubmit={handleAddProject} className="rounded-xl border border-[#3B82F6]/40 bg-[#111B2E] p-5 space-y-4 shadow-xl">
          <h2 className="text-sm font-semibold text-white">Create New Portfolio Project</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Project Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Real-Time Distributed Task Engine"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">GitHub Repository URL</label>
              <input
                type="url"
                placeholder="https://github.com/username/project"
                value={newGithub}
                onChange={(e) => setNewGithub(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Description & Architecture</label>
            <textarea
              rows={2}
              placeholder="Describe what the project does, problems solved, and architectural highlights..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Technologies (comma separated)</label>
            <input
              type="text"
              placeholder="React, Node.js, PostgreSQL, TypeScript, Redis"
              value={newTechs}
              onChange={(e) => setNewTechs(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-medium text-white cursor-pointer"
            >
              Save Project Planner
            </button>
          </div>
        </form>
      )}

      {/* Projects List */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
          Active Project Portfolio ({projects.length})
        </h2>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#111B2E]/50 p-8 text-center space-y-2">
            <FolderKanban className="w-10 h-10 text-slate-600 mx-auto" />
            <h3 className="text-sm font-medium text-white">No projects added yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Adopt a suggested idea above or click &quot;Add Custom Project&quot; to track your milestones and GitHub portfolio links.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-slate-800 bg-[#111B2E] p-5 space-y-4 shadow-md"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          proj.status === "completed"
                            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                            : proj.status === "in-progress"
                              ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                              : "bg-slate-800 text-slate-300 border border-slate-700"
                        }`}
                      >
                        {proj.status}
                      </span>
                      {proj.githubUrl && (
                        <a
                          href={proj.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#3B82F6] hover:underline"
                        >
                          <Github className="w-3.5 h-3.5" />
                          <span>Repository</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white mt-1">{proj.title}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={proj.status}
                      onChange={(e) =>
                        handleUpdateStatus(proj.id, e.target.value as ProjectItem["status"])
                      }
                      className="rounded-lg border border-slate-700 bg-[#080E1A] px-2.5 py-1 text-xs text-white focus:outline-none"
                    >
                      <option value="planning">Planning</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(proj.id)}
                      aria-label="Delete project"
                      className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300">{proj.description}</p>

                {proj.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {proj.technologies.map((tech, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-slate-300 border border-slate-700"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                {/* Milestones Checklist */}
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Milestones Checklist
                  </span>
                  <div className="space-y-1.5">
                    {proj.milestones.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleToggleMilestone(proj.id, m.id)}
                        className={`w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                          m.done
                            ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200"
                            : "bg-[#080E1A] border-slate-800 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${m.done ? "text-emerald-400" : "text-slate-600"}`}
                        />
                        <span className={`text-xs ${m.done ? "line-through opacity-80" : ""}`}>
                          {m.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
