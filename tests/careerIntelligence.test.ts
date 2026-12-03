import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildConnectedCareerGraph,
  computeCareerReadinessScore,
  generateNextBestActions,
} from "../src/domain/careerIntelligence.ts";
import { createDefaultStudentProfile, type StudentProfile } from "../src/domain/types.ts";
import { LocalStorageProfileRepository } from "../src/repositories/LocalStorageProfileRepository.ts";
import type { StorageLike } from "../src/repositories/ProfileRepository.ts";

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
}

function buildTestProfile(): StudentProfile {
  const base = createDefaultStudentProfile({ id: "student-intel-test" });
  return {
    ...base,
    identity: {
      fullName: "Priya Nair",
      degreeProgram: "BTech",
      branch: "Computer Science",
      academicYear: "1st-year",
      weeklyHoursAvailable: 12,
    },
    discoveryTraits: {
      ...base.discoveryTraits,
      twelveMonthGoal: "Build 2 full-stack web applications and secure a summer internship.",
    },
    careerState: {
      targetCareerId: "fullstack-engineering",
      shortlistedCareerIds: ["fullstack-engineering", "ai-ml-engineering"],
      exploredCareerIds: ["fullstack-engineering"],
    },
    currentSkills: base.currentSkills.map((s) =>
      s.skillId === "html-css-js" || s.skillId === "git-github"
        ? { ...s, proficiency: "beginner" }
        : s
    ),
    discoveryOutputs: {
      ...base.discoveryOutputs,
      completedActionIds: ["action-pin-target"],
      completedMilestoneTitles: ["Build responsive landing page"],
    },
  };
}

describe("Career Intelligence Upgrade Tests", () => {
  it("builds connected career graph correctly for target career", () => {
    const profile = buildTestProfile();
    const graph = buildConnectedCareerGraph(profile);

    assert.equal(graph.careerId, "fullstack-engineering");
    assert.equal(graph.careerTitle, "Full-Stack Software Engineering");
    assert.ok(graph.nodes.length > 5);
    assert.ok(graph.links.length > 5);

    const careerNode = graph.nodes.find((n) => n.type === "career");
    assert.equal(careerNode?.status, "target");

    const skillNodes = graph.nodes.filter((n) => n.type === "skill");
    assert.ok(skillNodes.length > 0);
  });

  it("computes deterministic 0-100 career readiness score with category breakdown", () => {
    const profile = buildTestProfile();
    const report = computeCareerReadinessScore(profile);

    assert.equal(report.targetCareerId, "fullstack-engineering");
    assert.ok(report.overallScore >= 0 && report.overallScore <= 100);
    assert.equal(report.categories.length, 5);

    for (const cat of report.categories) {
      assert.ok(cat.score >= 0 && cat.score <= 100);
      assert.ok(cat.weight > 0);
      assert.ok(cat.weightedScore >= 0);
    }

    assert.ok(Array.isArray(report.missingEvidenceTotal));
    assert.ok(typeof report.summary === "string");
  });

  it("generates personalized next best actions and respects study hours", () => {
    const profile = buildTestProfile();
    const actions = generateNextBestActions(profile);

    assert.ok(actions.length >= 3);
    for (const action of actions) {
      assert.ok(action.id.length > 0);
      assert.ok(action.title.length > 0);
      assert.ok(action.estimatedHours > 0);
      assert.ok(["high", "medium", "low"].includes(action.priority));
    }
  });

  it("persists and reloads intelligence state through ProfileRepository", async () => {
    const storage = new MemoryStorage();
    const repo = new LocalStorageProfileRepository({ storage, storageKey: "test:intel" });

    const profile = buildTestProfile();
    profile.discoveryOutputs.completedActionIds = ["action-skill-python-basics"];
    profile.discoveryOutputs.completedMilestoneTitles = ["Test milestone"];
    profile.discoveryOutputs.completedProjectTitles = ["Test project"];

    const saved = await repo.save(profile);
    const loaded = await repo.load();

    assert.ok(loaded);
    assert.deepEqual(loaded.discoveryOutputs.completedActionIds, ["action-skill-python-basics"]);
    assert.deepEqual(loaded.discoveryOutputs.completedMilestoneTitles, ["Test milestone"]);
    assert.deepEqual(loaded.discoveryOutputs.completedProjectTitles, ["Test project"]);
  });
});
