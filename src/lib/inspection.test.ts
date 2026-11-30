import { describe, expect, it } from "vitest";

import { createInspectionReport } from "@/lib/inspection";

const baseReplay = {
  Version: "2.55.17.97650",
  Timestamp: "2026-08-08T17:29:45Z",
  ReplayLength: "00:20:00",
  MapInfo: { MapName: "Synthetic Map", MapId: "SyntheticMap" },
  GameMode: "stormLeague",
  Region: "na",
  Players: [
    {
      Name: "SyntheticOne",
      BattleTagName: "SyntheticOne#1001",
      PlayerToonId: "1-Hero-1-1001",
      Team: "blue",
      IsWinner: false,
      PlayerHero: { HeroName: "Johanna", HeroId: "Johanna" },
      Disconnects: [
        {
          LeaveReason: "intentional",
          DisconnectTime: "00:08:00",
          RejoinTime: "00:09:30",
        },
      ],
      ScoreResult: {
        Deaths: 9,
        Takedowns: 2,
        Assists: 3,
        ExperienceContribution: 8000,
      },
    },
    {
      Name: "SyntheticTwo",
      BattleTagName: "SyntheticTwo#1002",
      PlayerToonId: "1-Hero-1-1002",
      Team: "blue",
      IsWinner: false,
      PlayerHero: { HeroName: "Raynor", HeroId: "Raynor" },
      Disconnects: [],
      ScoreResult: {
        Deaths: 2,
        Takedowns: 7,
        Assists: 4,
        ExperienceContribution: 12000,
      },
    },
  ],
  TeamChatMessages: [
    {
      PlayerSender: "1-Hero-1-1001",
      Timestamp: "00:10:10.500",
      Text: "kill yourself",
      MessageTarget: "allies",
    },
  ],
  Messages: [
    {
      PlayerSender: "1-Hero-1-1001",
      Timestamp: "00:10:10.750",
      Message: "(00:10:10) [Allies] SyntheticOne: kill yourself",
    },
  ],
};

describe("createInspectionReport", () => {
  it("normalizes replay facts and keeps the report private and non-conclusive", () => {
    const report = createInspectionReport(baseReplay, {
      filename: "synthetic.StormReplay",
      checksum: "a".repeat(64),
    });

    expect(report.match.map).toBe("Synthetic Map");
    expect(report.players).toHaveLength(2);
    expect(report.parser.exactProtocol).toBe(false);
    expect(report.coverage.voiceChat).toBe(false);
    expect(report.limitations.join(" ")).toContain("not findings or guilt scores");
  });

  it("creates direct disconnect evidence and heuristic chat/death signals", () => {
    const report = createInspectionReport(baseReplay, {
      filename: "synthetic.StormReplay",
      checksum: "b".repeat(64),
    });
    const player = report.players[0];

    expect(player.signals.map((signal) => signal.kind)).toEqual([
      "disconnect",
      "typed_toxicity",
      "high_death_count",
    ]);
    expect(player.signals[0].confidence).toBe("direct");
    expect(player.signals[1].confidence).toBe("heuristic");
    expect(player.reviewPriority).toBeGreaterThan(0);
  });

  it("deduplicates chat represented in both parser message collections", () => {
    const report = createInspectionReport(baseReplay, {
      filename: "synthetic.StormReplay",
      checksum: "c".repeat(64),
    });

    expect(report.players[0].chatMessages).toHaveLength(1);
  });

  it("does not treat the absence of supported signals as exculpatory evidence", () => {
    const report = createInspectionReport(baseReplay, {
      filename: "synthetic.StormReplay",
      checksum: "d".repeat(64),
    });
    const player = report.players[1];

    expect(player.signals).toEqual([]);
    expect(player.reviewPriority).toBe(0);
  });
});

