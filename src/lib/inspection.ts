import { z } from "zod";

export const SIGNAL_KINDS = [
  "disconnect",
  "typed_toxicity",
  "high_death_count",
] as const;
export type InspectionSignalKind = (typeof SIGNAL_KINDS)[number];

export const REVIEW_OUTCOMES = [
  "benign",
  "concerning",
  "inconclusive",
  "needs_more_evidence",
] as const;
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];

export interface InspectionChatMessage {
  timestamp: string;
  timestampSeconds: number | null;
  text: string;
  scope: string;
}

export interface InspectionSignal {
  id: string;
  playerId: string;
  kind: InspectionSignalKind;
  severity: "low" | "medium" | "high";
  confidence: "direct" | "heuristic";
  timestamp?: string;
  title: string;
  observedFact: string;
  interpretation: string;
  caveat: string;
  source: string;
}

export interface InspectionPlayer {
  id: string;
  displayIdentifier: string;
  hero: string;
  team: string;
  result: "win" | "loss";
  deaths: number;
  takedowns: number;
  assists: number;
  experienceContribution: number;
  disconnectCount: number;
  chatMessages: InspectionChatMessage[];
  signals: InspectionSignal[];
  reviewPriority: number;
}

export interface InspectionReport {
  id: string;
  source: "parser" | "synthetic_demo";
  filename: string;
  checksum: string;
  parser: {
    name: string;
    version: string;
    replayBuild: string;
    exactProtocol: boolean;
  };
  match: {
    playedAt: string;
    map: string;
    mapId?: string;
    gameMode: string;
    region: string;
    duration: string;
  };
  players: InspectionPlayer[];
  coverage: {
    roster: boolean;
    scoreScreen: boolean;
    disconnects: boolean;
    typedChat: boolean;
    voiceChat: false;
    visionReconstruction: false;
  };
  limitations: string[];
}

const disconnectSchema = z
  .object({
    LeaveReason: z.string().optional().default("unknown"),
    DisconnectTime: z.string(),
    RejoinTime: z.string().nullable().optional(),
  })
  .passthrough();

const playerSchema = z
  .object({
    Name: z.string().min(1).max(256),
    BattleTagName: z.string().max(256).nullable().optional(),
    PlayerToonId: z.string().min(1).max(256),
    Team: z.string().max(40),
    IsWinner: z.boolean(),
    PlayerHero: z
      .object({
        HeroName: z.string().max(256).nullable().optional(),
        HeroId: z.string().max(256).nullable().optional(),
      })
      .nullable()
      .optional(),
    Disconnects: z.array(disconnectSchema).max(100).optional().default([]),
    ScoreResult: z
      .object({
        Deaths: z.number().int().nonnegative().optional().default(0),
        Takedowns: z.number().int().nonnegative().optional().default(0),
        Assists: z.number().int().nonnegative().optional().default(0),
        ExperienceContribution: z.number().int().nonnegative().optional().default(0),
      })
      .passthrough()
      .optional()
      .default({
        Deaths: 0,
        Takedowns: 0,
        Assists: 0,
        ExperienceContribution: 0,
      }),
  })
  .passthrough();

const messageSchema = z
  .object({
    PlayerSender: z.string().max(256),
    Timestamp: z.string().max(64),
    Text: z.string().max(4000).optional(),
    Message: z.string().max(5000).optional(),
    MessageTarget: z.string().max(100).optional(),
  })
  .passthrough();

const heroesDecodeSchema = z
  .object({
    Version: z.string().min(1).max(100),
    Timestamp: z.string().max(100),
    ReplayLength: z.string().max(100),
    MapInfo: z
      .object({
        MapName: z.string().max(256),
        MapId: z.string().max(256).optional(),
      })
      .passthrough(),
    GameMode: z.string().max(100),
    Region: z.string().max(100),
    Players: z.array(playerSchema).min(1).max(20),
    Messages: z.array(messageSchema).max(5000).optional().default([]),
    TeamChatMessages: z.array(messageSchema).max(5000).optional().default([]),
  })
  .passthrough();

type HeroesDecodeReplay = z.infer<typeof heroesDecodeSchema>;

const toxicityRules: Array<{
  label: string;
  severity: "medium" | "high";
  pattern: RegExp;
}> = [
  {
    label: "death-directed or self-harm language",
    severity: "high",
    pattern: /\b(kys|kill yourself|go die)\b/i,
  },
  {
    label: "targeted abusive language",
    severity: "medium",
    pattern: /\b(fuck you|you(?:'re| are)\s+(?:an?\s+)?(?:idiot|moron|trash|retard(?:ed)?))\b/i,
  },
];

function timestampSeconds(value?: string | null) {
  if (!value) return null;
  const match = value.match(/^(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function boundedText(value: string, max = 500) {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function messageText(message: z.infer<typeof messageSchema>) {
  if (message.Text) return boundedText(message.Text);
  if (!message.Message) return "";
  const formatted = message.Message.match(
    /^\([^)]*\)\s+\[[^\]]+\]\s+[^:]+:\s*(.*)$/,
  );
  return boundedText(formatted?.[1] ?? message.Message);
}

function messagesByPlayer(replay: HeroesDecodeReplay) {
  const result = new Map<string, InspectionChatMessage[]>();
  const seen = new Set<string>();

  for (const message of [...replay.TeamChatMessages, ...replay.Messages]) {
    const text = messageText(message);
    if (!text) continue;
    const seconds = timestampSeconds(message.Timestamp);
    const key = `${message.PlayerSender}:${Math.floor(seconds ?? -1)}:${text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = result.get(message.PlayerSender) ?? [];
    existing.push({
      timestamp: message.Timestamp,
      timestampSeconds: seconds,
      text,
      scope: message.MessageTarget ?? "recorded chat",
    });
    result.set(message.PlayerSender, existing);
  }

  return result;
}

function buildSignals(
  player: z.infer<typeof playerSchema>,
  chatMessages: InspectionChatMessage[],
  teamAverageDeaths: number,
) {
  const signals: InspectionSignal[] = [];

  player.Disconnects.forEach((disconnect, index) => {
    const start = timestampSeconds(disconnect.DisconnectTime);
    const end = timestampSeconds(disconnect.RejoinTime);
    const duration =
      start !== null && end !== null && end >= start ? `${Math.round(end - start)} seconds` : "an unknown duration";
    signals.push({
      id: `${player.PlayerToonId}-disconnect-${index}`,
      playerId: player.PlayerToonId,
      kind: "disconnect",
      severity: end === null ? "high" : "medium",
      confidence: "direct",
      timestamp: disconnect.DisconnectTime,
      title: "Disconnect recorded",
      observedFact: `The replay records a ${disconnect.LeaveReason} disconnect lasting ${duration}.`,
      interpretation: "A disconnect is relevant to participation review, but it does not establish intent.",
      caveat: "Client, network, server, or deliberate actions can produce the same recorded event.",
      source: "HeroesDecode Players[].Disconnects",
    });
  });

  chatMessages.forEach((message, index) => {
    const rule = toxicityRules.find((candidate) => candidate.pattern.test(message.text));
    if (!rule) return;
    signals.push({
      id: `${player.PlayerToonId}-typed-toxicity-${index}`,
      playerId: player.PlayerToonId,
      kind: "typed_toxicity",
      severity: rule.severity,
      confidence: "heuristic",
      timestamp: message.timestamp,
      title: "Potentially abusive typed chat",
      observedFact: `Recorded chat: “${message.text}”`,
      interpretation: `An English phrase rule flagged possible ${rule.label}.`,
      caveat: "Phrase matching can miss context, quotations, reclaimed language, other languages, and sarcasm.",
      source: "HeroesDecode TeamChatMessages / Messages",
    });
  });

  const deaths = player.ScoreResult.Deaths;
  if (deaths >= 8 && deaths >= teamAverageDeaths + 3) {
    signals.push({
      id: `${player.PlayerToonId}-death-count`,
      playerId: player.PlayerToonId,
      kind: "high_death_count",
      severity: "low",
      confidence: "heuristic",
      title: "Elevated death count",
      observedFact: `The score screen records ${deaths} deaths, compared with a team average of ${teamAverageDeaths.toFixed(1)}.`,
      interpretation: "This can prioritize timeline review; it is not evidence of intentional feeding by itself.",
      caveat: "Hero role, match length, strategy, skill differences, and ordinary mistakes can explain high deaths.",
      source: "HeroesDecode Players[].ScoreResult.Deaths",
    });
  }

  return signals;
}

function priority(signals: InspectionSignal[]) {
  return Math.min(
    100,
    signals.reduce((score, signal) => {
      if (signal.kind === "disconnect") return score + (signal.severity === "high" ? 30 : 20);
      if (signal.kind === "typed_toxicity") return score + (signal.severity === "high" ? 30 : 15);
      return score + 10;
    }, 0),
  );
}

export function createInspectionReport(
  input: unknown,
  file: { filename: string; checksum: string },
  parserVersion = "HeroesDecode 1.6.0",
): InspectionReport {
  const replay = heroesDecodeSchema.parse(input);
  const chatByPlayer = messagesByPlayer(replay);
  const teamDeaths = new Map<string, number[]>();
  replay.Players.forEach((player) => {
    const values = teamDeaths.get(player.Team) ?? [];
    values.push(player.ScoreResult.Deaths);
    teamDeaths.set(player.Team, values);
  });

  const players = replay.Players.map<InspectionPlayer>((player) => {
    const chats = chatByPlayer.get(player.PlayerToonId) ?? [];
    const deaths = teamDeaths.get(player.Team) ?? [0];
    const average = deaths.reduce((sum, value) => sum + value, 0) / deaths.length;
    const signals = buildSignals(player, chats, average);
    return {
      id: player.PlayerToonId,
      displayIdentifier: boundedText(player.BattleTagName || player.Name, 256),
      hero: boundedText(player.PlayerHero?.HeroName || player.PlayerHero?.HeroId || "Unknown", 256),
      team: player.Team,
      result: player.IsWinner ? "win" : "loss",
      deaths: player.ScoreResult.Deaths,
      takedowns: player.ScoreResult.Takedowns,
      assists: player.ScoreResult.Assists,
      experienceContribution: player.ScoreResult.ExperienceContribution,
      disconnectCount: player.Disconnects.length,
      chatMessages: chats,
      signals,
      reviewPriority: priority(signals),
    };
  });

  return {
    id: `inspection-${file.checksum.slice(0, 16)}`,
    source: "parser",
    filename: boundedText(file.filename, 255),
    checksum: file.checksum,
    parser: {
      name: "HeroesToolChest/HeroesDecode",
      version: parserVersion,
      replayBuild: replay.Version,
      exactProtocol: false,
    },
    match: {
      playedAt: replay.Timestamp,
      map: boundedText(replay.MapInfo.MapName, 256),
      mapId: replay.MapInfo.MapId,
      gameMode: replay.GameMode,
      region: replay.Region,
      duration: replay.ReplayLength,
    },
    players,
    coverage: {
      roster: true,
      scoreScreen: true,
      disconnects: true,
      typedChat: true,
      voiceChat: false,
      visionReconstruction: false,
    },
    limitations: [
      "Signals prioritize human review; they are not findings or guilt scores.",
      "Typed chat can be incomplete and voice communication is not present in the replay.",
      "Death counts and disconnects do not establish intent.",
      "Vision and fog-of-war state are not reconstructed, so this report cannot determine map hacking.",
      "Replay files are not signed by Blizzard and can be modified.",
      "Display identifiers do not establish who controlled an account.",
    ],
  };
}

