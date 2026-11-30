import { describe, expect, it } from "vitest";

import { submissionSchema } from "@/lib/submission-schema";

const validSubmission = {
  playerIdentifier: "SyntheticPlayer#1234",
  region: "NA",
  partyInformation: "",
  matchDate: "2026-11-01",
  approximateTime: "19:42",
  externalMatchId: "DEMO-001",
  gameMode: "Storm League",
  map: "Towers of Doom",
  heroes: "Nova",
  categories: ["afk_non_participation"],
  description: "A synthetic description long enough for independent review context.",
  observedFacts: "The hero remained in the Hall of Storms for three visible minutes.",
  evidenceDemonstrates: "The replay demonstrates the hero position over that interval.",
  hypothesis: "The contributor suspects intentional non-participation.",
  timestamps: "08:12–11:47",
  externalUrls: ["https://example.com/synthetic-evidence"],
  submitterAlias: "Demo contributor",
  attachments: [],
  privacyAcknowledged: true,
  unverifiedAcknowledged: true,
  website: "",
};

describe("submission schema", () => {
  it("accepts a fully separated evidence narrative", () => {
    expect(submissionSchema.safeParse(validSubmission).success).toBe(true);
  });

  it("requires at least one incident topic", () => {
    const result = submissionSchema.safeParse({ ...validSubmission, categories: [] });
    expect(result.success).toBe(false);
  });

  it("rejects unrecognized categories", () => {
    const result = submissionSchema.safeParse({
      ...validSubmission,
      categories: ["guilty_player"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-http evidence URLs", () => {
    const result = submissionSchema.safeParse({
      ...validSubmission,
      externalUrls: ["javascript:alert(1)"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects malformed or impossible match dates before the database cast", () => {
    expect(
      submissionSchema.safeParse({ ...validSubmission, matchDate: "tomorrow-ish" }).success,
    ).toBe(false);
    expect(
      submissionSchema.safeParse({ ...validSubmission, matchDate: "2026-02-30" }).success,
    ).toBe(false);
  });

  it("rejects malformed approximate times", () => {
    expect(
      submissionSchema.safeParse({ ...validSubmission, approximateTime: "29:99" }).success,
    ).toBe(false);
  });
});

