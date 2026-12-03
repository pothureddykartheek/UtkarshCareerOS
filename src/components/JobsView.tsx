import { useState } from "react";
import { Briefcase, Plus, ExternalLink, Building2, MapPin, Calendar, Trash2, CheckCircle2 } from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { getCareerTrackById } from "../data/careerCatalog.ts";
import { formatAcademicYearLabel } from "../domain/profileSync.ts";
import type { JobApplicationItem } from "../domain/types.ts";

export function JobsView() {
  const {
    profile,
    saveProfile,
    authoritativeTargetCareerId,
    authoritativeTargetCareerTitle,
  } = useCareerOS();

  const applications = profile.discoveryOutputs.jobApplications || [];
  const targetTrack = getCareerTrackById(authoritativeTargetCareerId);
  const academicYearLabel = formatAcademicYearLabel(profile.identity.academicYear);

  const [isAdding, setIsAdding] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const sampleJobRecommendations = targetTrack
    ? [
        {
          title: `Entry-Level ${targetTrack.title}`,
          company: "Global Tech Solutions Inc.",
          location: "Bengaluru / Hybrid",
          match: "94% Skill Alignment",
        },
        {
          title: `Graduate Intern - ${targetTrack.title}`,
          company: "Apex Enterprise Systems",
          location: "Remote",
          match: "88% Skill Alignment",
        },
      ]
    : [
        {
          title: "Graduate Associate Technologist",
          company: "Innovate Labs",
          location: "Hyderabad / Remote",
          match: "85% Alignment",
        },
      ];

  async function handleAddApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!jobTitle.trim() || !company.trim()) return;

    const newItem: JobApplicationItem = {
      id: `app_${Date.now().toString(36)}`,
      title: jobTitle.trim(),
      company: company.trim(),
      location: location.trim() || "Remote / India",
      status: "applied",
      appliedDate: new Date().toISOString().split("T")[0],
      notes: notes.trim(),
    };

    const nextApplications = [newItem, ...applications];
    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        jobApplications: nextApplications,
      },
    });

    setJobTitle("");
    setCompany("");
    setLocation("");
    setNotes("");
    setIsAdding(false);
  }

  async function handleUpdateStatus(appId: string, status: JobApplicationItem["status"]) {
    const nextApplications = applications.map((a) => (a.id === appId ? { ...a, status } : a));
    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        jobApplications: nextApplications,
      },
    });
  }

  async function handleDeleteApplication(appId: string) {
    const nextApplications = applications.filter((a) => a.id !== appId);
    await saveProfile({
      ...profile,
      updatedAt: new Date().toISOString(),
      discoveryOutputs: {
        ...profile.discoveryOutputs,
        jobApplications: nextApplications,
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30">
              Module 7
            </span>
            <span className="text-xs text-slate-400">Internship & Job Matching Tracker</span>
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">Internships & Jobs Tracker</h1>
          <p className="text-sm text-slate-400">
            Career-based job matches and application pipeline for{" "}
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
          <span>{isAdding ? "Cancel" : "Track New Application"}</span>
        </button>
      </div>

      {/* Recommended Positions based on Target Career */}
      <div className="rounded-xl border border-slate-800 bg-[#111B2E] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-[#3B82F6]" />
          <h2 className="text-sm font-semibold text-white">Recommended Target Roles</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sampleJobRecommendations.map((rec, idx) => (
            <div key={idx} className="p-3.5 rounded-lg border border-slate-800 bg-[#080E1A] space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#8B5CF6] uppercase">{rec.match}</span>
                  <span className="text-[10px] text-slate-400">{rec.location}</span>
                </div>
                <h3 className="text-sm font-bold text-white mt-1">{rec.title}</h3>
                <div className="text-xs text-slate-400">{rec.company}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const newItem: JobApplicationItem = {
                    id: `app_${Date.now().toString(36)}_${idx}`,
                    title: rec.title,
                    company: rec.company,
                    location: rec.location,
                    status: "applied",
                    appliedDate: new Date().toISOString().split("T")[0],
                    notes: "Imported from recommended target role match.",
                  };
                  await saveProfile({
                    ...profile,
                    updatedAt: new Date().toISOString(),
                    discoveryOutputs: {
                      ...profile.discoveryOutputs,
                      jobApplications: [newItem, ...applications],
                    },
                  });
                }}
                className="w-full mt-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition-colors cursor-pointer"
              >
                + Track This Application
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Add Application Form */}
      {isAdding && (
        <form onSubmit={handleAddApplication} className="rounded-xl border border-[#3B82F6]/40 bg-[#111B2E] p-5 space-y-4 shadow-xl">
          <h2 className="text-sm font-semibold text-white">Add Job / Internship Application</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Job Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Software Engineer Intern"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Company / Organization</label>
              <input
                type="text"
                required
                placeholder="e.g. Acme Corporation"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Location</label>
              <input
                type="text"
                placeholder="e.g. Bengaluru / Remote"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Notes & Referral</label>
              <input
                type="text"
                placeholder="e.g. Applied via alumni portal"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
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
              Save Application
            </button>
          </div>
        </form>
      )}

      {/* Applications Pipeline Tracker */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
          Application Pipeline Tracker ({applications.length})
        </h2>

        {applications.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#111B2E]/50 p-8 text-center space-y-2">
            <Briefcase className="w-10 h-10 text-slate-600 mx-auto" />
            <h3 className="text-sm font-medium text-white">No applications tracked yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Track your job and internship pipeline by clicking &quot;Track New Application&quot; or adopting a recommended role.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {applications.map((app) => (
              <div
                key={app.id}
                className="rounded-xl border border-slate-800 bg-[#111B2E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        app.status === "selected"
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : app.status === "interview"
                            ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                            : app.status === "rejected"
                              ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                              : "bg-slate-800 text-slate-300 border border-slate-700"
                      }`}
                    >
                      {app.status}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">Applied: {app.appliedDate}</span>
                  </div>
                  <h3 className="text-base font-bold text-white">{app.title}</h3>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-[#3B82F6]" />
                      <span>{app.company}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8B5CF6]" />
                      <span>{app.location}</span>
                    </span>
                  </div>
                  {app.notes && <p className="text-xs text-slate-300 italic pt-1">{app.notes}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={app.status}
                    onChange={(e) =>
                      handleUpdateStatus(app.id, e.target.value as JobApplicationItem["status"])
                    }
                    className="rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-1.5 text-xs text-white focus:outline-none"
                  >
                    <option value="applied">Applied</option>
                    <option value="interview">Interview</option>
                    <option value="selected">Selected</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDeleteApplication(app.id)}
                    aria-label="Delete application"
                    className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
