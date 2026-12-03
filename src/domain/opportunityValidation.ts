import { OPPORTUNITIES_CATALOG } from "../data/opportunitiesCatalog.ts";
import { isValidHttpsUrl } from "./catalogValidation.ts";
import type {
  OpportunityCategory,
  OpportunityRecord,
  OpportunityVerificationStatus,
} from "./types.ts";

export const UNSUPPORTED_SCHEDULE_LABELS = [
  "open annual cycle",
  "quarterly intake",
  "rolling admissions",
  "semi-annual",
  "annual spring",
  "seasonal / annual cycle",
] as const;

export interface OpportunityCatalogIssue {
  id: string;
  message: string;
}

export interface OpportunityCatalogValidationResult {
  valid: boolean;
  total: number;
  verifiedCount: number;
  unverifiedCount: number;
  sampleCount: number;
  issues: OpportunityCatalogIssue[];
}

export function formatUnconfirmedField(value: string | null | undefined): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed.length > 0 ? trimmed : "Not confirmed";
}

export function isUnsupportedScheduleString(value: string | null | undefined): boolean {
  if (!value) return false;
  const lower = value.toLowerCase().trim();
  return UNSUPPORTED_SCHEDULE_LABELS.some((label) => lower.includes(label));
}

export function validateOpportunitiesCatalog(
  records: readonly OpportunityRecord[] = OPPORTUNITIES_CATALOG
): OpportunityCatalogValidationResult {
  const issues: OpportunityCatalogIssue[] = [];
  const seenIds = new Set<string>();
  let verifiedCount = 0;
  let unverifiedCount = 0;
  let sampleCount = 0;

  for (const opp of records) {
    const id = opp.id?.trim() || "(missing-id)";
    if (seenIds.has(id)) {
      issues.push({ id, message: `Duplicate opportunity id '${id}'.` });
    }
    seenIds.add(id);

    if (!opp.title?.trim()) {
      issues.push({ id, message: "Missing opportunity title." });
    }

    if (isUnsupportedScheduleString(opp.deadline)) {
      issues.push({
        id,
        message: `Unsupported schedule label '${opp.deadline}' must not appear in deadline.`,
      });
    }

    if (opp.verificationStatus === "verified") {
      verifiedCount += 1;
      if (!opp.organizer?.trim()) {
        issues.push({ id, message: "Verified opportunity must specify an organizer." });
      }
      if (!isValidHttpsUrl(opp.officialDirectUrl)) {
        issues.push({ id, message: "Verified opportunity must have a valid HTTPS officialDirectUrl." });
      }
      if (!opp.eligibility?.trim()) {
        issues.push({ id, message: "Verified opportunity must include eligibility evidence." });
      }
      if (!opp.verificationEvidence?.trim()) {
        issues.push({ id, message: "Verified opportunity must include verificationEvidence." });
      }
      if (!opp.lastVerifiedDate?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(opp.lastVerifiedDate)) {
        issues.push({ id, message: "Verified opportunity must include ISO YYYY-MM-DD lastVerifiedDate." });
      }
    } else if (opp.verificationStatus === "unverified") {
      unverifiedCount += 1;
      if (opp.lastVerifiedDate !== null) {
        issues.push({ id, message: "Unverified listing must not claim a lastVerifiedDate." });
      }
      if (opp.officialDirectUrl !== null && !isValidHttpsUrl(opp.officialDirectUrl)) {
        issues.push({ id, message: "Unverified listing external reference URL must be HTTPS or null." });
      }
    } else if (opp.verificationStatus === "sample") {
      sampleCount += 1;
      if (opp.officialDirectUrl !== null) {
        issues.push({ id, message: "Sample opportunity must NEVER provide an application/source URL." });
      }
      if (opp.deadline !== null) {
        issues.push({ id, message: "Sample opportunity must NEVER provide an invented deadline." });
      }
      if (opp.eligibility !== null) {
        issues.push({ id, message: "Sample opportunity must NEVER provide invented eligibility." });
      }
      if (opp.stipendOrAward !== null) {
        issues.push({ id, message: "Sample opportunity must NEVER provide an invented stipend or award." });
      }
      if (opp.lastVerifiedDate !== null) {
        issues.push({ id, message: "Sample opportunity must NEVER have a lastVerifiedDate." });
      }
      if (opp.organizer !== null) {
        issues.push({ id, message: "Sample opportunity must not claim a real organizer." });
      }
    } else {
      issues.push({
        id,
        message: `Unknown verificationStatus '${String(opp.verificationStatus)}'.`,
      });
    }
  }

  return {
    valid: issues.length === 0,
    total: records.length,
    verifiedCount,
    unverifiedCount,
    sampleCount,
    issues,
  };
}

export interface OpportunityFilterOptions {
  statusFilter?: "all" | OpportunityVerificationStatus;
  categoryFilter?: "all" | OpportunityCategory;
  sectorFilter?: string;
}

export interface FilteredOpportunitiesResult {
  all: OpportunityRecord[];
  verified: OpportunityRecord[];
  unverified: OpportunityRecord[];
  samples: OpportunityRecord[];
}

export function filterOpportunities(
  records: readonly OpportunityRecord[] = OPPORTUNITIES_CATALOG,
  options?: OpportunityFilterOptions
): FilteredOpportunitiesResult {
  const statusFilter = options?.statusFilter ?? "all";
  const categoryFilter = options?.categoryFilter ?? "all";
  const sectorFilter = options?.sectorFilter && options.sectorFilter !== "all" ? options.sectorFilter : null;

  const matching = records.filter((opp) => {
    if (statusFilter !== "all" && opp.verificationStatus !== statusFilter) return false;
    if (categoryFilter !== "all" && opp.category !== categoryFilter) return false;
    if (sectorFilter && opp.sector !== sectorFilter) return false;
    return true;
  });

  return {
    all: matching,
    verified: matching.filter((o) => o.verificationStatus === "verified"),
    unverified: matching.filter((o) => o.verificationStatus === "unverified"),
    samples: matching.filter((o) => o.verificationStatus === "sample"),
  };
}
