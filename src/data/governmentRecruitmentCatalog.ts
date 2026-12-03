import type { CareerStage } from "../domain/types.ts";

export interface GovernmentRecruitmentPathway {
  id: string;
  name: string;
  organization: string;
  shortOrg: string;
  targetRole: string;
  sector: string;
  educationalQualification: string;
  minEducationStage: CareerStage;
  ageCriteria: string;
  selectionProcess: string[];
  syllabusAreas: string[];
  officialNotificationUrl: string;
  verifiedApplicationCycle: string;
  activeCycleNote: string;
  isOfficialVerified: boolean;
  relatedCareerIds: string[];
  tags: string[];
}

export const GOVERNMENT_RECRUITMENT_CATALOG: GovernmentRecruitmentPathway[] = [
  {
    id: "govt-upsc-cse",
    name: "UPSC Civil Services Examination (CSE)",
    organization: "Union Public Service Commission",
    shortOrg: "UPSC",
    targetRole: "Indian Administrative Service (IAS), IPS, IFS, IRS & Central Group A Services",
    sector: "Government and Civil Services",
    educationalQualification: "Bachelor's degree in any discipline from a recognized university",
    minEducationStage: "undergraduate",
    ageCriteria: "21 to 32 years (General category; age relaxations for OBC/SC/ST/PwBD as per central government norms)",
    selectionProcess: [
      "Stage 1: Preliminary Examination (Objective — General Studies Paper I + CSAT Paper II)",
      "Stage 2: Main Examination (9 Conventional Descriptive Papers including 1 Optional Subject)",
      "Stage 3: Personality Test / Interview (Conducted by UPSC Board)",
    ],
    syllabusAreas: [
      "Indian Polity, Constitution & Governance",
      "Indian & World History, Geography & Heritage",
      "Macroeconomics, Sustainable Development & Budgeting",
      "Environmental Ecology, Biodiversity & Climate Change",
      "Ethics, Integrity and Aptitude (General Studies Paper IV)",
      "General Mental Ability, Data Sufficiency & Reading Comprehension (CSAT)",
    ],
    officialNotificationUrl: "https://upsc.gov.in",
    verifiedApplicationCycle: "Annual examination cycle (Official notification released annually in February)",
    activeCycleNote: "Check upsc.gov.in for current year notification, active application windows, and official gazette.",
    isOfficialVerified: true,
    relatedCareerIds: ["upsc-civil-services", "public-policy-development"],
    tags: ["Civil Services", "IAS", "IPS", "All India Services", "Graduation Required"],
  },
  {
    id: "govt-upsc-ese",
    name: "UPSC Engineering Services Examination (ESE / IES)",
    organization: "Union Public Service Commission",
    shortOrg: "UPSC",
    targetRole: "Assistant Executive Engineer / Assistant Director (Central Engineering Services)",
    sector: "Engineering and Core Industries",
    educationalQualification: "Degree in Engineering (BE / BTech) in Civil, Mechanical, Electrical, or Electronics & Telecommunication",
    minEducationStage: "undergraduate",
    ageCriteria: "21 to 30 years (as on 1st January of examination year; relaxation for reserved categories)",
    selectionProcess: [
      "Stage 1: Preliminary Examination (Objective — Paper I General Studies & Engineering Aptitude + Paper II Discipline Specific)",
      "Stage 2: Main Examination (Conventional — 2 Discipline Specific Engineering Papers)",
      "Stage 3: Personality Test (200 marks interview)",
    ],
    syllabusAreas: [
      "General Studies & Engineering Aptitude (Ethics, Project Management, Standards)",
      "Core Discipline Subjects (Civil / Mechanical / Electrical / Electronics)",
      "Engineering Mathematics & Material Science",
    ],
    officialNotificationUrl: "https://upsc.gov.in",
    verifiedApplicationCycle: "Annual cycle (Notified in September-October for following year examination)",
    activeCycleNote: "Official rules and seat matrix published on upsc.gov.in.",
    isOfficialVerified: true,
    relatedCareerIds: ["psu-gate-engineering", "core-mechanical-aerospace", "civil-infrastructure-engineering"],
    tags: ["Engineering", "Core Industries", "Central Govt", "BTech Required"],
  },
  {
    id: "govt-ssc-cgl",
    name: "SSC Combined Graduate Level Examination (SSC CGL)",
    organization: "Staff Selection Commission",
    shortOrg: "SSC",
    targetRole: "Assistant Section Officer (CSS/MEA), Inspector (CGST/Income Tax), Sub-Inspector (CBI), Auditor",
    sector: "Government and Civil Services",
    educationalQualification: "Bachelor's degree from a recognized university or institute",
    minEducationStage: "undergraduate",
    ageCriteria: "18 to 30 or 32 years depending on specific post (Relaxation for OBC/SC/ST)",
    selectionProcess: [
      "Tier-I: Computer Based Test (Objective Multiple Choice)",
      "Tier-II: Mathematical Abilities, Reasoning, English Comprehension, General Awareness & Computer Knowledge + Data Entry Speed Test (DEST)",
    ],
    syllabusAreas: [
      "Quantitative Aptitude & Advanced Mathematics",
      "General Intelligence & Logical Reasoning",
      "English Language & Reading Comprehension",
      "General Awareness, Indian Polity & Current Affairs",
      "Computer Literacy and Basic Application Tools",
    ],
    officialNotificationUrl: "https://ssc.gov.in",
    verifiedApplicationCycle: "Annual recruitment cycle (Notified as per SSC Annual Examination Calendar)",
    activeCycleNote: "Check ssc.gov.in for official notification updates and post-wise eligibility annexures.",
    isOfficialVerified: true,
    relatedCareerIds: ["ssc-cgl-examinations", "state-civil-services"],
    tags: ["SSC", "Central Government", "Group B", "Group C", "Graduate Level"],
  },
  {
    id: "govt-ibps-po",
    name: "IBPS Probationary Officer / Management Trainee (IBPS PO)",
    organization: "Institute of Banking Personnel Selection",
    shortOrg: "IBPS",
    targetRole: "Probationary Officer / Management Trainee across participating Public Sector Banks",
    sector: "Banking and Finance",
    educationalQualification: "Graduation (Degree) in any discipline from a recognized university",
    minEducationStage: "undergraduate",
    ageCriteria: "20 to 30 years (as on specified cut-off date; relaxations as per government norms)",
    selectionProcess: [
      "Phase 1: Preliminary Examination (Online Objective — English, Quantitative Aptitude, Reasoning)",
      "Phase 2: Main Examination (Objective + English Descriptive Letter & Essay)",
      "Phase 3: Common Interview (Conducted by Participating Banks & Coordinated by IBPS)",
    ],
    syllabusAreas: [
      "Data Analysis & Interpretation",
      "Reasoning & Computer Aptitude",
      "English Language Comprehension & Essay Writing",
      "General Economy, Banking Awareness & Financial Terminology",
    ],
    officialNotificationUrl: "https://www.ibps.in",
    verifiedApplicationCycle: "Annual cycle (Official notification released around July-August annually)",
    activeCycleNote: "Refer to ibps.in for participating bank vacancy disclosures and exam schedules.",
    isOfficialVerified: true,
    relatedCareerIds: ["banking-po-clerk", "rbi-grade-b-finance"],
    tags: ["Public Sector Bank", "PO", "Finance", "Any Graduate"],
  },
  {
    id: "govt-sbi-po",
    name: "SBI Probationary Officer Recruitment",
    organization: "State Bank of India",
    shortOrg: "SBI",
    targetRole: "Probationary Officer (Scale-I) in State Bank of India",
    sector: "Banking and Finance",
    educationalQualification: "Graduation in any discipline from a recognized University (final year students eligible to apply provisionally)",
    minEducationStage: "undergraduate",
    ageCriteria: "21 to 30 years (as of cut-off date published in official notice)",
    selectionProcess: [
      "Phase-I: Preliminary Examination (100 marks online test)",
      "Phase-II: Main Examination (Objective 200 marks + Descriptive 50 marks)",
      "Phase-III: Psychometric Test, Group Discussion & Personal Interview (50 marks)",
    ],
    syllabusAreas: [
      "Advanced Data Interpretation & Quantitative Techniques",
      "Critical Reasoning & Logical Puzzles",
      "Banking Awareness, RBI Guidelines & Financial Current Affairs",
      "English Descriptive Communication & Argumentation",
    ],
    officialNotificationUrl: "https://sbi.co.in/web/careers",
    verifiedApplicationCycle: "Annual recruitment cycle (Notified between September and November)",
    activeCycleNote: "Visit sbi.co.in/web/careers for official notices and selection roll lists.",
    isOfficialVerified: true,
    relatedCareerIds: ["banking-po-clerk", "investment-banking-fpna"],
    tags: ["SBI", "Banking Leader", "Management Scale-I", "Finance"],
  },
  {
    id: "govt-rbi-grade-b",
    name: "Reserve Bank of India Grade 'B' Officer Recruitment",
    organization: "Reserve Bank of India",
    shortOrg: "RBI",
    targetRole: "Grade 'B' (General) Officer in Central Bank of India",
    sector: "Banking and Finance",
    educationalQualification: "Minimum 60% marks (50% for SC/ST/PwBD) in Bachelor's degree or Master's degree equivalent",
    minEducationStage: "undergraduate",
    ageCriteria: "21 to 30 years (32 for candidates possessing M.Phil. / Ph.D. degrees)",
    selectionProcess: [
      "Phase-I: Online Examination (General Awareness, Quantitative Aptitude, English, Reasoning)",
      "Phase-II: Online Examination (Paper I Economic & Social Issues, Paper II English Writing, Paper III Finance & Management)",
      "Phase-III: Interview (Conducted at RBI Zonal Centres)",
    ],
    syllabusAreas: [
      "Economic & Social Issues (Growth, Poverty, Monetary Policy, Globalization)",
      "Finance & Financial Systems (RBI Functions, Capital Markets, Risk Management)",
      "Management & Organizational Behavior Principles",
      "English Analytical Writing & Precision Drafting",
    ],
    officialNotificationUrl: "https://opportunities.rbi.org.in",
    verifiedApplicationCycle: "Annual recruitment notification (Typically published between April and June)",
    activeCycleNote: "Refer to opportunities.rbi.org.in for official recruitment notifications and cutoff marks.",
    isOfficialVerified: true,
    relatedCareerIds: ["rbi-grade-b-finance", "public-policy-development", "banking-po-clerk"],
    tags: ["Central Bank", "Monetary Policy", "Grade B", "Premier Finance"],
  },
  {
    id: "govt-psu-gate",
    name: "PSU Engineering Recruitment via GATE",
    organization: "Public Sector Undertakings (IOCL, ONGC, NTPC, BHEL, GAIL, PowerGrid, NPCIL, BARC)",
    shortOrg: "PSUs / Maharatna",
    targetRole: "Graduate Executive Trainee (GET) / Engineer Trainee / Scientific Officer",
    sector: "Engineering and Core Industries",
    educationalQualification: "Four-year Bachelor's degree in Engineering (BE / BTech) in relevant discipline with minimum 60-65% marks",
    minEducationStage: "undergraduate",
    ageCriteria: "Typically 26 to 28 years as of cut-off date (Varies slightly by individual PSU notification)",
    selectionProcess: [
      "Stage 1: GATE Score Merit Cutoff (Normalized marks in relevant engineering discipline paper)",
      "Stage 2: Group Discussion (GD) or Group Task (GT) on contemporary technical/industrial topics",
      "Stage 3: Personal Technical & Behavioral Interview",
    ],
    syllabusAreas: [
      "Core Engineering Syllabus as per Graduate Aptitude Test in Engineering (GATE)",
      "Engineering Mathematics & Numerical Methods",
      "General Aptitude (Verbal & Numerical Ability)",
    ],
    officialNotificationUrl: "https://gate2026.iitk.ac.in",
    verifiedApplicationCycle: "Annual recruitment cycle following GATE results (Notified March to June annually)",
    activeCycleNote: "Each Maharatna/Navratna PSU issues separate employment notifications based on valid GATE scorecard.",
    isOfficialVerified: true,
    relatedCareerIds: ["psu-gate-engineering", "core-mechanical-aerospace", "civil-infrastructure-engineering"],
    tags: ["PSU", "Maharatna", "Core Engineering", "GATE", "Energy & Heavy Industry"],
  },
  {
    id: "govt-defence-nda",
    name: "National Defence Academy (NDA & NA) Examination",
    organization: "Union Public Service Commission & Ministry of Defence",
    shortOrg: "UPSC / NDA",
    targetRole: "Cadet -> Commissioned Officer (Lieutenant / Sub-Lieutenant / Flying Officer)",
    sector: "Defence and Public Safety",
    educationalQualification: "Class 12 pass (Army wing: any stream; Air Force & Naval wings: Physics and Mathematics mandatory)",
    minEducationStage: "class-12",
    ageCriteria: "16.5 to 19.5 years during course commencement (Strict age window per notification)",
    selectionProcess: [
      "Stage 1: Written Examination (Mathematics 300 marks + General Ability Test 600 marks)",
      "Stage 2: Services Selection Board (SSB) 5-Day Interview (Intelligence, Psychological Tests, Outdoor Tasks)",
      "Stage 3: Comprehensive Medical Examination by Military Medical Board",
    ],
    syllabusAreas: [
      "Mathematics (Algebra, Trigonometry, Calculus, Statistics, Vector Analysis)",
      "General Ability (English, Physics, Chemistry, General Science, History, Geography, Current Events)",
      "Physical Fitness, Leadership Stamina and Situation Reaction",
    ],
    officialNotificationUrl: "https://joinindianarmy.nic.in",
    verifiedApplicationCycle: "Conducted twice a year (NDA-I notified in December/January, NDA-II in May/June)",
    activeCycleNote: "Visit upsc.gov.in and joinindianarmy.nic.in for official course commencement rules.",
    isOfficialVerified: true,
    relatedCareerIds: ["defence-officer-commission", "police-investigation-cbi"],
    tags: ["Armed Forces", "Army", "Navy", "Air Force", "Officer Commission", "Class 12 Entry"],
  },
  {
    id: "govt-defence-cds",
    name: "Combined Defence Services Examination (CDS)",
    organization: "Union Public Service Commission & Ministry of Defence",
    shortOrg: "UPSC / CDS",
    targetRole: "Commissioned Officer in Indian Military Academy (IMA), Naval Academy, Air Force Academy, or OTA",
    sector: "Defence and Public Safety",
    educationalQualification: "Graduation degree for IMA/OTA; Engineering degree for Naval Academy; Degree with Physics & Math or Engineering for AFA",
    minEducationStage: "undergraduate",
    ageCriteria: "19 to 24 or 25 years depending on academy (IMA/INA/AFA: 19-24, OTA: 19-25)",
    selectionProcess: [
      "Stage 1: Written Examination (English, General Knowledge, Elementary Mathematics)",
      "Stage 2: 5-Day Services Selection Board (SSB) Testing",
      "Stage 3: Medical Examination by Armed Forces Medical Board",
    ],
    syllabusAreas: [
      "Elementary Mathematics (Arithmetic, Algebra, Geometry, Mensuration)",
      "English Usage, Grammar, Synonyms, Comprehension",
      "General Knowledge, Indian History, Geography & Current Affairs",
    ],
    officialNotificationUrl: "https://joinindianarmy.nic.in",
    verifiedApplicationCycle: "Conducted twice a year (CDS-I and CDS-II notifications)",
    activeCycleNote: "Refer to upsc.gov.in for detailed instructions and military academy allocation rules.",
    isOfficialVerified: true,
    relatedCareerIds: ["defence-officer-commission", "police-investigation-cbi"],
    tags: ["CDS", "Armed Forces", "Graduate Entry", "Officer Commission"],
  },
  {
    id: "govt-state-psc",
    name: "State Public Service Commission Civil Services (Group-I)",
    organization: "State Public Service Commissions (TSPSC, APPSC, KPSC, MPSC, UPPSC, BPSC, TNPSC)",
    shortOrg: "State PSC",
    targetRole: "Deputy Collector, Deputy Superintendent of Police (DSP), Commercial Tax Officer, RDO",
    sector: "Government and Civil Services",
    educationalQualification: "Degree of a recognized University in any discipline",
    minEducationStage: "undergraduate",
    ageCriteria: "18/21 to 35-44 years (Varies by state gazette; extensive age relaxations for state domiciles & categories)",
    selectionProcess: [
      "Stage 1: Preliminary Screening Examination (Objective General Studies & Mental Ability)",
      "Stage 2: Written Main Examination (Conventional descriptive papers including State History & Economy)",
      "Stage 3: Oral Interview / Personality Test",
    ],
    syllabusAreas: [
      "General Studies & Mental Ability",
      "History, Culture & Geography of the respective State",
      "Indian Constitution, Governance & Public Administration",
      "Economy of India & State-specific Development Policies",
    ],
    officialNotificationUrl: "https://upsc.gov.in",
    verifiedApplicationCycle: "Periodically notified by individual State Governments based on departmental cadre review",
    activeCycleNote: "Check official portal of your respective State PSC for active notification gazettes.",
    isOfficialVerified: true,
    relatedCareerIds: ["state-civil-services", "upsc-civil-services"],
    tags: ["State PSC", "Deputy Collector", "DSP", "State Administration"],
  },
  {
    id: "govt-ugc-net",
    name: "UGC NET & CSIR NET (Assistant Professor & JRF)",
    organization: "National Testing Agency (NTA) on behalf of UGC & CSIR",
    shortOrg: "NTA / UGC",
    targetRole: "Assistant Professor in Universities/Colleges and Junior Research Fellow (JRF)",
    sector: "Education and Research",
    educationalQualification: "Master's degree or equivalent with at least 55% marks (50% for OBC/SC/ST/PwBD)",
    minEducationStage: "post-graduate",
    ageCriteria: "No upper age limit for Assistant Professor; JRF: up to 30 years (with statutory relaxations)",
    selectionProcess: [
      "Paper-I: Teaching & Research Aptitude (50 questions, 100 marks)",
      "Paper-II: Domain Subject Chosen by Candidate (100 questions, 200 marks, computer-based test)",
    ],
    syllabusAreas: [
      "Teaching Aptitude, Research Methodology & Higher Education System",
      "Communication, Reasoning & Data Interpretation",
      "Discipline-specific Master's syllabus (80+ subject options)",
    ],
    officialNotificationUrl: "https://ugcnet.nta.ac.in",
    verifiedApplicationCycle: "Conducted twice a year (June & December cycles)",
    activeCycleNote: "Check ugcnet.nta.ac.in for subject lists, cutoff percentages, and fellowship awards.",
    isOfficialVerified: true,
    relatedCareerIds: ["academic-professor-ugc-net", "scientific-research-fellow"],
    tags: ["Teaching", "University Professor", "JRF", "Master Degree Required"],
  },
  {
    id: "govt-rrb-ntpc",
    name: "Railway Recruitment Board Non-Technical (RRB NTPC)",
    organization: "Railway Recruitment Boards, Ministry of Railways",
    shortOrg: "RRB / Railways",
    targetRole: "Station Master, Goods Guard, Senior Commercial cum Ticket Clerk, Traffic Assistant",
    sector: "Government and Civil Services",
    educationalQualification: "University Degree or its equivalent for Graduate posts; 12th (+2 Stage) for Undergraduate posts",
    minEducationStage: "class-12",
    ageCriteria: "18 to 33 or 36 years (Relaxations as notified in Centralized Employment Notice)",
    selectionProcess: [
      "1st Stage Computer Based Test (CBT)",
      "2nd Stage Computer Based Test (CBT)",
      "Computer Based Aptitude Test / Typing Skill Test (as applicable for role)",
      "Document Verification and Medical Examination",
    ],
    syllabusAreas: [
      "General Awareness (Current Events, Science, Indian Railways, General Knowledge)",
      "Mathematics (Number System, Percentages, Time & Work, Algebra)",
      "General Intelligence and Reasoning",
    ],
    officialNotificationUrl: "https://indianrailways.gov.in",
    verifiedApplicationCycle: "Notified periodically by Railway Recruitment Control Board (CEN notifications)",
    activeCycleNote: "Consult regional RRB portals (e.g., rrbcdg.gov.in, rrbsecunderabad.nic.in) for active notifications.",
    isOfficialVerified: true,
    relatedCareerIds: ["ssc-cgl-examinations", "state-civil-services"],
    tags: ["Indian Railways", "RRB", "Central Ministry", "NTPC"],
  },
];

export function getGovernmentPathwayById(id: string): GovernmentRecruitmentPathway | undefined {
  return GOVERNMENT_RECRUITMENT_CATALOG.find((item) => item.id === id);
}

export function searchGovernmentPathways(options?: {
  query?: string;
  sector?: string;
  minStage?: CareerStage;
}): GovernmentRecruitmentPathway[] {
  let list = GOVERNMENT_RECRUITMENT_CATALOG;

  if (options?.sector && options.sector !== "all") {
    list = list.filter((p) => p.sector.toLowerCase() === options.sector?.toLowerCase());
  }

  if (options?.query && options.query.trim()) {
    const q = options.query.toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.organization.toLowerCase().includes(q) ||
        p.shortOrg.toLowerCase().includes(q) ||
        p.targetRole.toLowerCase().includes(q) ||
        p.syllabusAreas.some((s) => s.toLowerCase().includes(q)) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  return list;
}
