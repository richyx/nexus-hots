import { describe, expect, it } from "vitest";

import { buildDashboardData } from "@/lib/dashboard";
import { demoMatches, demoPlayers, demoSubmissions } from "@/lib/demo-data";

const snapshot = {
  submissions: demoSubmissions,
  matches: demoMatches,
  players: demoPlayers,
  source: "demo" as const,
};

describe("dashboard aggregation", () => {
  it("counts repository entities and evidence files", () => {
    expect(buildDashboardData(snapshot).metrics).toEqual({
      submissions: 5,
      uniqueMatches: 4,
      observedPlayers: 4,
      replays: 3,
      screenshots: 4,
      videos: 1,
    });
  });

  it("does not count repeated submissions as distinct matches within a day", () => {
    const sameDaySnapshot = {
      ...snapshot,
      submissions: [
        demoSubmissions[0],
        { ...demoSubmissions[1], createdAt: demoSubmissions[0].createdAt },
      ],
      matches: [demoMatches[0]],
    };
    const octoberNineteenth = buildDashboardData(sameDaySnapshot).submissionsOverTime[0];

    expect(octoberNineteenth).toEqual({
      date: "Oct 19",
      submissions: 2,
      uniqueMatches: 1,
    });
  });

  it("builds category and region distributions from submissions", () => {
    const dashboard = buildDashboardData(snapshot);

    expect(dashboard.categoryDistribution).toContainEqual({
      name: "AFK / non-participation",
      value: 2,
    });
    expect(dashboard.regionDistribution).toContainEqual({ name: "NA", value: 3 });
  });
});

