import { CAREER_CATALOG } from "../data/careerCatalog.ts";
import {
  CURATED_LEARNING_CATALOG,
  type CatalogResourceKind,
  type CuratedCatalogEntry,
} from "../data/learningCatalog.ts";

export interface CatalogValidationIssue {
  index: number;
  entryId: string;
  message: string;
}

export interface CatalogValidationResult {
  valid: boolean;
  totalEntries: number;
  issues: CatalogValidationIssue[];
}

export interface ResolvedCatalogSelection {
  entries: CuratedCatalogEntry[];
  rejectedIds: string[];
  duplicateIdsRemoved: string[];
  noVerifiedMatch: boolean;
  notice?: string;
}

const VALID_CAREER_ID_SET = new Set(CAREER_CATALOG.map((track) => track.id));
const VALID_KINDS = new Set<CatalogResourceKind>(["learning-resource", "opportunity"]);
const VALID_LEVELS = new Set(["beginner", "intermediate", "all-levels"]);
const VALID_COSTS = new Set(["free", "freemium"]);

export function isValidHttpsUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      !hostname ||
      !hostname.includes(".") ||
      hostname === "localhost" ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function validateLearningCatalog(
  entries: readonly CuratedCatalogEntry[] = CURATED_LEARNING_CATALOG
): CatalogValidationResult {
  const issues: CatalogValidationIssue[] = [];
  const seenIds = new Set<string>();

  entries.forEach((entry, index) => {
    const entryId = typeof entry.id === "string" ? entry.id.trim() : "";

    if (!entryId || !/^[a-z0-9-]+$/.test(entryId)) {
      issues.push({
        index,
        entryId: entryId || `(index:${index})`,
        message: "Catalog entry ID must be non-empty kebab-case ASCII.",
      });
    } else if (seenIds.has(entryId)) {
      issues.push({
        index,
        entryId,
        message: `Duplicate catalog ID '${entryId}'.`,
      });
    } else {
      seenIds.add(entryId);
    }

    if (!entry.title?.trim()) {
      issues.push({ index, entryId, message: "Missing title." });
    }
    if (!entry.provider?.trim()) {
      issues.push({ index, entryId, message: "Missing provider." });
    }
    if (!entry.description?.trim()) {
      issues.push({ index, entryId, message: "Missing description." });
    }
    if (!VALID_KINDS.has(entry.kind)) {
      issues.push({ index, entryId, message: `Invalid kind '${String(entry.kind)}'.` });
    }
    if (!VALID_LEVELS.has(entry.level)) {
      issues.push({ index, entryId, message: `Invalid level '${String(entry.level)}'.` });
    }
    if (!VALID_COSTS.has(entry.cost)) {
      issues.push({ index, entryId, message: `Invalid cost '${String(entry.cost)}'.` });
    }
    if (!isValidHttpsUrl(entry.url)) {
      issues.push({
        index,
        entryId,
        message: `Invalid or non-HTTPS URL '${String(entry.url)}'.`,
      });
    }
    if (!Array.isArray(entry.careerIds) || entry.careerIds.length === 0) {
      issues.push({ index, entryId, message: "Missing careerIds mapping." });
    } else {
      for (const careerId of entry.careerIds) {
        if (!VALID_CAREER_ID_SET.has(careerId)) {
          issues.push({
            index,
            entryId,
            message: `Unknown canonical careerId '${careerId}'.`,
          });
        }
      }
    }
    if (!Array.isArray(entry.skillTags) || entry.skillTags.length === 0) {
      issues.push({ index, entryId, message: "Missing skillTags." });
    }
  });

  return {
    valid: issues.length === 0,
    totalEntries: entries.length,
    issues,
  };
}

/**
 * Resolves raw resource IDs strictly against the curated catalog.
 * - Unknown IDs and entries with invalid HTTPS URLs are dropped.
 * - Duplicate IDs are deduplicated while preserving order.
 * - Gemini can never supply or rewrite URLs.
 */
export function resolveCatalogResourcesByIds(
  rawIds: unknown,
  options?: {
    catalog?: readonly CuratedCatalogEntry[];
    allowedKinds?: readonly CatalogResourceKind[];
    maxItems?: number;
    noMatchNotice?: string;
  }
): ResolvedCatalogSelection {
  const catalog = options?.catalog ?? CURATED_LEARNING_CATALOG;
  const maxItems = options?.maxItems ?? 6;
  const allowedKinds = options?.allowedKinds ? new Set(options.allowedKinds) : null;

  const catalogMap = new Map<string, CuratedCatalogEntry>();
  for (const item of catalog) {
    if (isValidHttpsUrl(item.url) && !catalogMap.has(item.id)) {
      catalogMap.set(item.id, item);
    }
  }

  const entries: CuratedCatalogEntry[] = [];
  const seen = new Set<string>();
  const rejectedIds: string[] = [];
  const duplicateIdsRemoved: string[] = [];

  if (Array.isArray(rawIds)) {
    for (const candidate of rawIds) {
      if (typeof candidate !== "string") continue;
      const id = candidate.trim();
      if (!id) continue;

      if (seen.has(id)) {
        duplicateIdsRemoved.push(id);
        continue;
      }

      const found = catalogMap.get(id);
      if (!found || (allowedKinds && !allowedKinds.has(found.kind))) {
        rejectedIds.push(id);
        continue;
      }

      seen.add(id);
      entries.push(found);
      if (entries.length >= maxItems) break;
    }
  }

  const noVerifiedMatch = entries.length === 0;
  return {
    entries,
    rejectedIds,
    duplicateIdsRemoved,
    noVerifiedMatch,
    notice: noVerifiedMatch
      ? options?.noMatchNotice ??
        "No curated catalog entry matched this specific topic yet."
      : undefined,
  };
}

export function findCatalogEntriesForContext(options: {
  careerIds?: readonly string[];
  skillTags?: readonly string[];
  kind?: CatalogResourceKind;
  maxItems?: number;
  catalog?: readonly CuratedCatalogEntry[];
}): CuratedCatalogEntry[] {
  const catalog = options.catalog ?? CURATED_LEARNING_CATALOG;
  const careerSet = new Set(options.careerIds ?? []);
  const skillSet = new Set(options.skillTags ?? []);
  const maxItems = options.maxItems ?? 6;

  const scored = catalog
    .filter((entry) => isValidHttpsUrl(entry.url))
    .filter((entry) => (!options.kind ? true : entry.kind === options.kind))
    .map((entry) => {
      let score = 0;
      for (const cid of entry.careerIds) {
        if (careerSet.has(cid)) score += 3;
      }
      for (const tag of entry.skillTags) {
        if (skillSet.has(tag)) score += 2;
      }
      if (entry.cost === "free") score += 1;
      return { entry, score };
    })
    .filter((item) => item.score > 1)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, maxItems).map((item) => item.entry);
}
