import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { OPPORTUNITIES_CATALOG } from "../src/data/opportunitiesCatalog.ts";
import {
  filterOpportunities,
  formatUnconfirmedField,
  isUnsupportedScheduleString,
  validateOpportunitiesCatalog,
} from "../src/domain/opportunityValidation.ts";
import {
  createDefaultStudentProfile,
  type OpportunityRecord,
} from "../src/domain/types.ts";
import { LocalStorageProfileRepository } from "../src/repositories/LocalStorageProfileRepository.ts";
import type { StorageLike } from "../src/repositories/ProfileRepository.ts";
import { runOpportunityScout } from "../server/multiAgent/agents.ts";
import type { GeminiClientLike } from "../server/aiProvider.ts";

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

describe("Discover Opportunities — Truthfulness, Separation & Anti-Fabrication", () => {
  it("validates the production OPPORTUNITIES_CATALOG passes all anti-fabrication invariants", () => {
    const result = validateOpportunitiesCatalog(OPPORTUNITIES_CATALOG);
    assert.equal(result.valid, true, JSON.stringify(result.issues));
    assert.ok(result.verifiedCount >= 4, "Should contain verified official student programs");
    assert.ok(result.unverifiedCount >= 1, "Should explicitly classify unverified portals");
    assert.ok(result.sampleCount >= 1, "Should explicitly classify illustrative samples");
  });

  it("contains zero fabricated generic homepages or unsupported schedule labels", () => {
    const forbiddenUrls = [
      "https://www.upsc.gov.in/",
      "https://www.rbi.org.in/",
      "https://www.makeinindia.com/",
      "https://globallegalhackathon.com/",
      "https://mlh.io/seasons/2025/events",
    ];

    for (const opp of OPPORTUNITIES_CATALOG) {
      assert.equal(
        isUnsupportedScheduleString(opp.deadline),
        false,
        `Opportunity '${opp.id}' contains unsupported schedule '${opp.deadline}'`
      );
      if (opp.officialDirectUrl) {
        assert.equal(
          forbiddenUrls.includes(opp.officialDirectUrl),
          false,
          `Opportunity '${opp.id}' must not link to forbidden/stale URL '${opp.officialDirectUrl}'`
        );
      }
    }
  });

  it("ensures every verified opportunity includes direct URL, organizer, eligibility evidence, and lastVerifiedDate", () => {
    const verified = OPPORTUNITIES_CATALOG.filter((o) => o.verificationStatus === "verified");
    assert.ok(verified.length > 0);
    for (const opp of verified) {
      assert.ok(opp.organizer && opp.organizer.length > 0);
      assert.ok(opp.officialDirectUrl?.startsWith("https://"));
      assert.ok(opp.eligibility && opp.eligibility.length > 0);
      assert.ok(opp.verificationEvidence && opp.verificationEvidence.length > 0);
      assert.match(opp.lastVerifiedDate ?? "", /^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("ensures every illustrative sample opportunity strictly omits deadlines, eligibility, stipends, and application URLs", () => {
    const samples = OPPORTUNITIES_CATALOG.filter((o) => o.verificationStatus === "sample");
    assert.ok(samples.length > 0);
    for (const opp of samples) {
      assert.equal(opp.organizer, null);
      assert.equal(opp.officialDirectUrl, null);
      assert.equal(opp.deadline, null);
      assert.equal(opp.eligibility, null);
      assert.equal(opp.stipendOrAward, null);
      assert.equal(opp.lastVerifiedDate, null);
    }
  });

  it("renders unconfirmed or null fields strictly as 'Not confirmed'", () => {
    assert.equal(formatUnconfirmedField(null), "Not confirmed");
    assert.equal(formatUnconfirmedField(undefined), "Not confirmed");
    assert.equal(formatUnconfirmedField("   "), "Not confirmed");
    assert.equal(formatUnconfirmedField("2026-05-01"), "2026-05-01");
  });

  it("rejects fabricated verified claims, sample URLs, and unsupported schedules in validator", () => {
    const badVerified: OpportunityRecord = {
      id: "bad-verified",
      title: "Unconfirmed Event",
      organizer: null,
      category: "hackathon",
      sector: "it-technology",
      description: "Missing evidence and date.",
      verificationStatus: "verified",
      officialDirectUrl: "http://insecure.example.com",
      verificationEvidence: "",
      eligibility: null,
      deadline: "Rolling Admissions",
      location: null,
      stipendOrAward: null,
      lastVerifiedDate: null,
      relatedCareerIds: [],
    };
    const badSample: OpportunityRecord = {
      id: "bad-sample",
      title: "Leaky Sample",
      organizer: "Invented Org",
      category: "internship",
      sector: "it-technology",
      description: "Sample with invented links and stipend.",
      verificationStatus: "sample",
      officialDirectUrl: "https://example.com/apply",
      verificationEvidence: "Sample",
      eligibility: "3rd-year students",
      deadline: "Quarterly Intake",
      location: "Remote",
      stipendOrAward: "INR 25,000/month",
      lastVerifiedDate: "2026-12-03",
      relatedCareerIds: [],
    };

    const validation = validateOpportunitiesCatalog([badVerified, badSample]);
    assert.equal(validation.valid, false);
    assert.ok(validation.issues.some((i) => i.id === "bad-verified" && i.message.includes("organizer")));
    assert.ok(validation.issues.some((i) => i.id === "bad-verified" && i.message.includes("HTTPS")));
    assert.ok(validation.issues.some((i) => i.id === "bad-sample" && i.message.includes("URL")));
    assert.ok(validation.issues.some((i) => i.id === "bad-sample" && i.message.includes("stipend")));
    assert.ok(validation.issues.some((i) => i.message.includes("Unsupported schedule")));
  });

  it("provides empty verified results cleanly when a category or sector has zero verified items", () => {
    const scholarshipFiltered = filterOpportunities(OPPORTUNITIES_CATALOG, {
      statusFilter: "all",
      categoryFilter: "scholarship",
    });
    assert.equal(scholarshipFiltered.verified.length, 0);
    assert.ok(scholarshipFiltered.samples.length >= 1, "Only labeled sample exists for scholarships");

    const financeVerified = filterOpportunities(OPPORTUNITIES_CATALOG, {
      statusFilter: "verified",
      sectorFilter: "banking-finance",
    });
    assert.equal(financeVerified.verified.length, 0);
    assert.equal(financeVerified.all.length, 0);
  });

  it("returns verified opportunity metadata (and 'Not confirmed' for unverified deadlines) from Opportunity Scout", async () => {
    const profile = createDefaultStudentProfile({ id: "scout-truth-test" });
    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            selectedIds: ["mlh-hackathons", "gsoc-program"],
            liveRetrievalStatus: "Matched 2 verified opportunities.",
          }),
        }),
      },
    };

    const envelope = await runOpportunityScout("run_truth_1", profile, {
      client: mockClient,
      apiKeyAvailable: true,
      groqApiKeyAvailable: false,
      openrouterApiKeyAvailable: false,
      primaryModel: "gemini-3.1-flash-lite",
      secondaryModel: null,
    });

    assert.equal(envelope.status, "completed");
    assert.equal(envelope.result?.opportunities.length, 2);
    for (const opp of envelope.result!.opportunities) {
      assert.equal(opp.verificationStatus, "verified");
      assert.ok(opp.organizer);
      assert.ok(opp.officialDirectUrl?.startsWith("https://"));
      assert.ok(opp.lastVerifiedDate);
      assert.equal(opp.deadline, "Not confirmed");
      assert.equal(isUnsupportedScheduleString(opp.deadline), false);
    }
  });

  it("preserves bookmarked opportunities and application tracking across profile persistence", async () => {
    const storage = new MemoryStorage();
    const repo = new LocalStorageProfileRepository({ storage });
    const profile = createDefaultStudentProfile({ id: "opp-bookmark-persist" });
    profile.discoveryOutputs.bookmarkedOpportunityIds = ["mlh-hackathons", "gsoc-program"];
    profile.discoveryOutputs.jobApplications = [
      {
        id: "app_1",
        title: "Google Summer of Code (GSoC)",
        company: "Google Open Source",
        location: "Global / Remote",
        status: "applied",
        appliedDate: "2026-12-03",
      },
    ];

    await repo.save(profile);
    const loaded = await repo.load();
    assert.deepEqual(loaded?.discoveryOutputs.bookmarkedOpportunityIds, [
      "mlh-hackathons",
      "gsoc-program",
    ]);
    assert.equal(loaded?.discoveryOutputs.jobApplications?.length, 1);
  });
});
