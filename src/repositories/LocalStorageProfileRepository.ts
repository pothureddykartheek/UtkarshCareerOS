import {
  CURRENT_PROFILE_SCHEMA_VERSION,
  createDefaultStudentProfile,
  type StudentProfile,
} from "../domain/types.ts";
import {
  validateAndMigrateProfile,
  type ProfileExportEnvelope,
  type ProfileRepository,
  type StorageLike,
} from "./ProfileRepository.ts";

export const DEFAULT_CAREEROS_STORAGE_KEY = "careeros:student_profile:v1";

export interface LocalStorageRepositoryOptions {
  storageKey?: string;
  storage?: StorageLike;
}

function resolveDefaultStorage(): StorageLike {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  throw new Error(
    "window.localStorage is unavailable in this runtime. Pass an explicit storage adapter."
  );
}

export class LocalStorageProfileRepository implements ProfileRepository {
  private readonly storageKey: string;
  private readonly storage: StorageLike;

  constructor(options?: LocalStorageRepositoryOptions) {
    this.storageKey = options?.storageKey ?? DEFAULT_CAREEROS_STORAGE_KEY;
    this.storage = options?.storage ?? resolveDefaultStorage();
  }

  async load(): Promise<StudentProfile | null> {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) {
      return null;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error("Stored CareerOS profile data is corrupted JSON.");
    }

    const migrated = validateAndMigrateProfile(parsed);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "schemaVersion" in parsed &&
      (parsed as { schemaVersion?: unknown }).schemaVersion !== CURRENT_PROFILE_SCHEMA_VERSION
    ) {
      // Persist upgraded schema cleanly
      this.storage.setItem(this.storageKey, JSON.stringify(migrated));
    }

    return migrated;
  }

  async save(profile: StudentProfile): Promise<StudentProfile> {
    const normalized = validateAndMigrateProfile({
      ...profile,
      schemaVersion: CURRENT_PROFILE_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    });

    this.storage.setItem(this.storageKey, JSON.stringify(normalized));
    return normalized;
  }

  async reset(): Promise<void> {
    this.storage.removeItem(this.storageKey);
  }

  async exportJson(): Promise<string> {
    const current = (await this.load()) ?? createDefaultStudentProfile();
    const envelope: ProfileExportEnvelope = {
      app: "CareerOS",
      exportedAt: new Date().toISOString(),
      schemaVersion: CURRENT_PROFILE_SCHEMA_VERSION,
      profile: current,
    };
    return JSON.stringify(envelope, null, 2);
  }

  async importJson(rawJson: string): Promise<StudentProfile> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error("Import failed: file is not valid JSON.");
    }

    const candidate =
      typeof parsed === "object" &&
      parsed !== null &&
      "app" in parsed &&
      (parsed as { app?: unknown }).app === "CareerOS" &&
      "profile" in parsed
        ? (parsed as { profile: unknown }).profile
        : parsed;

    const validated = validateAndMigrateProfile(candidate);
    return this.save(validated);
  }
}
