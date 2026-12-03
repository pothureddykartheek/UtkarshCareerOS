import type { OpportunityRecord } from "../domain/types.ts";

/**
 * Curated Discover Opportunities Catalog.
 *
 * Strict Truthfulness Rules:
 * 1. "verified": Reserved strictly for genuine opportunities whose exact identity,
 *    organizer, eligibility evidence, and official direct URL were checked and confirmed.
 *    Any sub-field (such as exact cohort deadline or award amount) that cannot be verified
 *    remains `null` and is rendered as "Not confirmed".
 * 2. "unverified": Portal directories or listings where exact active event notices,
 *    eligibility, or deadlines could not be independently verified.
 * 3. "sample": Fictional illustrative examples only — NEVER provide invented deadlines,
 *    eligibility criteria, stipends, or external application URLs (`null` strictly).
 */
export const OPPORTUNITIES_CATALOG: readonly OpportunityRecord[] = [
  // ---------- Verified Opportunities ----------
  {
    id: "mlh-hackathons",
    title: "Major League Hacking (MLH) Student Hackathons",
    organizer: "Major League Hacking",
    category: "hackathon",
    sector: "it-technology",
    description:
      "Official directory of university and student hackathons operated under MLH season guidelines.",
    verificationStatus: "verified",
    officialDirectUrl: "https://mlh.io/events",
    verificationEvidence:
      "Verified official MLH events schedule URL via HTTPS; individual hackathon dates and rules vary per hosted event.",
    eligibility:
      "Currently enrolled high school or university/college students, or graduates within 12 months of graduation (per MLH official event eligibility).",
    deadline: null,
    location: "Global / In-Person & Digital",
    stipendOrAward: null,
    lastVerifiedDate: "2026-12-03",
    relatedCareerIds: [
      "fullstack-engineering",
      "mobile-app-engineering",
      "ai-ml-engineering",
      "product-management",
      "ui-ux-product-design",
      "solutions-devrel-engineering",
    ],
  },
  {
    id: "gsoc-program",
    title: "Google Summer of Code (GSoC)",
    organizer: "Google Open Source",
    category: "internship",
    sector: "it-technology",
    description:
      "Global online program pairing open-source contributors with mentoring organizations on multi-week coding projects.",
    verificationStatus: "verified",
    officialDirectUrl: "https://summerofcode.withgoogle.com/",
    verificationEvidence:
      "Verified official Google Summer of Code program portal via HTTPS.",
    eligibility:
      "Individuals aged 18+ who are students or open-source beginners in eligible countries/regions (per official GSoC Program Rules).",
    deadline: null,
    location: "Global / Remote",
    stipendOrAward: null,
    lastVerifiedDate: "2026-12-03",
    relatedCareerIds: [
      "backend-distributed-systems",
      "fullstack-engineering",
      "systems-embedded-engineering",
      "ai-ml-engineering",
      "cloud-devops-platform",
    ],
  },
  {
    id: "github-student-pack",
    title: "GitHub Student Developer Pack",
    organizer: "GitHub Education",
    category: "workshop",
    sector: "it-technology",
    description:
      "Verified student developer toolkit providing cloud, hosting, IDE, and educational partner benefits.",
    verificationStatus: "verified",
    officialDirectUrl: "https://education.github.com/pack",
    verificationEvidence:
      "Verified official GitHub Education Student Developer Pack program page via HTTPS.",
    eligibility:
      "Enrolled students aged 13+ in a degree or diploma-granting course with verifiable school email or student documentation.",
    deadline: null,
    location: "Global / Online",
    stipendOrAward: null,
    lastVerifiedDate: "2026-12-03",
    relatedCareerIds: [
      "fullstack-engineering",
      "backend-distributed-systems",
      "cloud-devops-platform",
      "mobile-app-engineering",
      "solutions-devrel-engineering",
    ],
  },
  {
    id: "kaggle-competitions",
    title: "Kaggle Competitions & Playground Challenges",
    organizer: "Kaggle",
    category: "competition",
    sector: "it-technology",
    description:
      "Official machine learning and data science competition directory featuring public benchmarks and playground challenges.",
    verificationStatus: "verified",
    officialDirectUrl: "https://www.kaggle.com/competitions",
    verificationEvidence:
      "Verified official Kaggle competitions directory URL via HTTPS.",
    eligibility:
      "Registered Kaggle account holders satisfying age requirements and competition-specific participation rules.",
    deadline: null,
    location: "Global / Online",
    stipendOrAward: null,
    lastVerifiedDate: "2026-12-03",
    relatedCareerIds: ["ai-ml-engineering", "data-engineering-analytics"],
  },
  {
    id: "picoctf-challenges",
    title: "picoCTF — Educational Cybersecurity Challenges",
    organizer: "Carnegie Mellon CyLab",
    category: "competition",
    sector: "it-technology",
    description:
      "Educational Capture The Flag (CTF) security challenge gym and student competition hosted by Carnegie Mellon University CyLab.",
    verificationStatus: "verified",
    officialDirectUrl: "https://picoctf.org/",
    verificationEvidence:
      "Verified official Carnegie Mellon CyLab picoCTF portal via HTTPS.",
    eligibility:
      "Practice gym open broadly; prize-eligible competition tracks apply to eligible middle/high-school and college student divisions per official rules.",
    deadline: null,
    location: "Global / Online",
    stipendOrAward: null,
    lastVerifiedDate: "2026-12-03",
    relatedCareerIds: ["cybersecurity-appsec", "systems-embedded-engineering"],
  },

  // ---------- Unverified Listings (Portal Directories / Unconfirmed Events) ----------
  {
    id: "unv-innovate-india",
    title: "MyGov Innovate India Challenges (Unverified Portal Directory)",
    organizer: "MyGov India",
    category: "hackathon",
    sector: "it-technology",
    description:
      "Public innovation portal listing various government and civic hackathons. Specific active event names, deadlines, and student eligibility are unverified here.",
    verificationStatus: "unverified",
    officialDirectUrl: "https://innovateindia.mygov.in/",
    verificationEvidence:
      "Unverified listing: link points to a general portal directory rather than a confirmed active hackathon notice.",
    eligibility: null,
    deadline: null,
    location: null,
    stipendOrAward: null,
    lastVerifiedDate: null,
    relatedCareerIds: ["fullstack-engineering", "ai-ml-engineering", "public-policy-development"],
  },
  {
    id: "unv-rbi-opportunities",
    title: "RBI Recruitment & Opportunities Directory (Unverified Notice)",
    organizer: "Reserve Bank of India",
    category: "internship",
    sector: "banking-finance",
    description:
      "Official RBI opportunities directory page. Active internship/recruitment openings, eligibility windows, and application closing dates are not verified in this listing.",
    verificationStatus: "unverified",
    officialDirectUrl: "https://opportunities.rbi.org.in/",
    verificationEvidence:
      "Unverified listing: portal directory URL exists, but no specific open cycle, deadline, or stipend is verified.",
    eligibility: null,
    deadline: null,
    location: null,
    stipendOrAward: null,
    lastVerifiedDate: null,
    relatedCareerIds: ["rbi-grade-b-finance", "banking-po-clerk"],
  },

  // ---------- Illustrative Sample Opportunities (Fictional Examples Only) ----------
  {
    id: "sample-swe-internship",
    title: "Sample: Campus Software Engineering Internship",
    organizer: null,
    category: "internship",
    sector: "it-technology",
    description:
      "Fictional example showing how a software engineering internship entry is displayed once connected to verified hiring feeds. Not a real opening.",
    verificationStatus: "sample",
    officialDirectUrl: null,
    verificationEvidence:
      "Illustrative fictional sample only. Contains no invented deadlines, eligibility, stipends, or application URLs.",
    eligibility: null,
    deadline: null,
    location: null,
    stipendOrAward: null,
    lastVerifiedDate: null,
    relatedCareerIds: ["fullstack-engineering"],
  },
  {
    id: "sample-policy-scholarship",
    title: "Sample: Public Policy Student Fellowship",
    organizer: null,
    category: "scholarship",
    sector: "government-civil-services",
    description:
      "Fictional example demonstrating scholarship card formatting while awaiting verified direct fellowship links. Not a real scholarship.",
    verificationStatus: "sample",
    officialDirectUrl: null,
    verificationEvidence:
      "Illustrative fictional sample only. Contains no invented deadlines, eligibility, stipends, or application URLs.",
    eligibility: null,
    deadline: null,
    location: null,
    stipendOrAward: null,
    lastVerifiedDate: null,
    relatedCareerIds: ["upsc-civil-services", "public-policy-development"],
  },
  {
    id: "sample-quant-workshop",
    title: "Sample: Quantitative Research Student Workshop",
    organizer: null,
    category: "workshop",
    sector: "banking-finance",
    description:
      "Fictional example illustrating a workshop card layout without fabricated organizers, schedules, stipends, or external links.",
    verificationStatus: "sample",
    officialDirectUrl: null,
    verificationEvidence:
      "Illustrative fictional sample only. Contains no invented deadlines, eligibility, stipends, or application URLs.",
    eligibility: null,
    deadline: null,
    location: null,
    stipendOrAward: null,
    lastVerifiedDate: null,
    relatedCareerIds: ["investment-banking-fpna", "rbi-grade-b-finance"],
  },
];
