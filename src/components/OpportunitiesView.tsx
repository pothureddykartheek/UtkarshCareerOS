import { useState } from "react";
import { Sparkles, ExternalLink, Calendar, Award, Landmark, Filter, CheckCircle2 } from "lucide-react";
import { useCareerOS } from "../context/CareerOSContext.tsx";
import { CAREER_SECTOR_LABELS } from "../domain/types.ts";

export interface OpportunityItem {
  id: string;
  title: string;
  organization: string;
  category: "hackathon" | "internship" | "competition" | "scholarship" | "workshop";
  sector: string;
  deadline: string;
  eligibility: string;
  sourceUrl: string;
  isVerifiedSample: boolean;
  description: string;
}

const SAMPLE_OPPORTUNITIES: OpportunityItem[] = [
  {
    id: "opp_1",
    title: "All-India AI & Open-Source Hackathon",
    organization: "Ministry of Electronics & IT / Innovation Cell",
    category: "hackathon",
    sector: "it-technology",
    deadline: "Open Annual Cycle",
    eligibility: "Undergraduate and Postgraduate students across India",
    sourceUrl: "https://innovateindia.mygov.in/",
    isVerifiedSample: false,
    description: "Build high-impact civic and commercial AI applications with mentorship from national tech leaders.",
  },
  {
    id: "opp_2",
    title: "Civil Services Mentorship & Research Fellowship",
    organization: "Public Policy Research Foundation",
    category: "scholarship",
    sector: "social-sciences-policy",
    deadline: "Quarterly Intake",
    eligibility: "Aspirants preparing for UPSC Civil Services or State PSC examinations",
    sourceUrl: "https://www.upsc.gov.in/",
    isVerifiedSample: true,
    description: "Stipendiary fellowship focusing on governance, legislative analysis, and public administration case studies.",
  },
  {
    id: "opp_3",
    title: "Quantitative Finance & Algorithmic Trading Summer School",
    organization: "National Financial Markets Academy",
    category: "workshop",
    sector: "banking-finance",
    deadline: "Rolling Admissions",
    eligibility: "Students with strong math, statistics, or programming backgrounds",
    sourceUrl: "https://www.rbi.org.in/",
    isVerifiedSample: true,
    description: "Intensive 4-week program covering derivatives pricing, risk modeling, and financial data structures.",
  },
  {
    id: "opp_4",
    title: "Core Engineering & Robotics Challenge",
    organization: "National Manufacturing Council",
    category: "competition",
    sector: "engineering-core",
    deadline: "Semi-Annual",
    eligibility: "B.Tech / B.E. students in Mechanical, Electrical, and Mechatronics",
    sourceUrl: "https://www.makeinindia.com/",
    isVerifiedSample: true,
    description: "Design autonomous industrial automation prototypes and compete for incubation grants.",
  },
  {
    id: "opp_5",
    title: "Global Legal Hackathon & Access to Justice",
    organization: "International Bar Association",
    category: "hackathon",
    sector: "law-legal",
    deadline: "Annual Spring",
    eligibility: "Law students and technologists collaborating on legal tech",
    sourceUrl: "https://globallegalhackathon.com/",
    isVerifiedSample: true,
    description: "Develop digital tools to streamline judicial case management and legal aid accessibility.",
  },
];

export function OpportunitiesView() {
  const { profile } = useCareerOS();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);

  const filteredOpportunities = SAMPLE_OPPORTUNITIES.filter((opp) => {
    if (selectedCategory === "all") return true;
    return opp.category === selectedCategory;
  });

  function toggleBookmark(id: string) {
    setBookmarkedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30">
            Module 5
          </span>
          <span className="text-xs text-slate-400">Curated Ecosystem Grants & Competitions</span>
        </div>
        <h1 className="text-2xl font-bold text-white mt-1">Opportunities & Competitions</h1>
        <p className="text-sm text-slate-400">
          Discover verified hackathons, scholarships, internships, and workshops matched to your stage and sector.
        </p>
      </div>

      {/* Notice Banner */}
      <div className="rounded-xl border border-blue-500/30 bg-[#111B2E] p-4 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-xs font-semibold text-white uppercase tracking-wider">
            Verified & Sample Listing Policy
          </h2>
          <p className="text-xs text-slate-300">
            CareerOS curates verified portals (UPSC, RBI, MyGov, official councils) alongside curated sample listings. Always verify exact deadlines and eligibility requirements on official host portals before applying.
          </p>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            selectedCategory === "all"
              ? "bg-[#3B82F6] text-white"
              : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
          }`}
        >
          All Opportunities ({SAMPLE_OPPORTUNITIES.length})
        </button>
        {["hackathon", "internship", "competition", "scholarship", "workshop"].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
              selectedCategory === cat
                ? "bg-[#3B82F6] text-white"
                : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
            }`}
          >
            {cat}s
          </button>
        ))}
      </div>

      {/* Opportunities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredOpportunities.map((opp) => {
          const isBookmarked = bookmarkedIds.includes(opp.id);
          return (
            <div
              key={opp.id}
              className="rounded-xl border border-slate-800 bg-[#111B2E] p-5 space-y-3.5 shadow-md flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-[#8B5CF6] border border-slate-700">
                    {opp.category}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#3B82F6]" />
                    <span>{opp.deadline}</span>
                  </span>
                </div>

                <h3 className="text-base font-bold text-white">{opp.title}</h3>
                <div className="text-xs font-semibold text-slate-400">{opp.organization}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{opp.description}</p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-800/80">
                <div className="text-[11px] text-slate-400">
                  <strong className="text-slate-300">Eligibility:</strong> {opp.eligibility}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleBookmark(opp.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                      isBookmarked
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                        : "border-slate-700 bg-slate-800 text-slate-300 hover:text-white"
                    }`}
                  >
                    {isBookmarked ? "Saved to Bookmarks" : "+ Save Opportunity"}
                  </button>

                  <a
                    href={opp.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    <span>Official Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
