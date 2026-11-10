import type {
  EvidenceFile,
  IncidentCategory,
  MatchRecord,
  ObservedPlayer,
  Submission,
} from "@/lib/domain";

const evidence = (
  id: string,
  submissionId: string,
  kind: EvidenceFile["kind"],
  filename: string,
  checksumSeed: string,
  matchId?: string,
): EvidenceFile => ({
  id,
  submissionId,
  matchId,
  kind,
  filename,
  size:
    kind === "video"
      ? 18_400_000
      : kind === "replay"
        ? 1_240_000
        : kind === "screenshot"
          ? 860_000
          : 0,
  checksum: checksumSeed.padEnd(64, "0"),
  validationStatus: "valid",
  createdAt: "2026-10-20T18:00:00.000Z",
});

export const demoMatches: MatchRecord[] = [
  {
    id: "match-synthetic-001",
    externalMatchId: "DEMO-7A31-01",
    matchDate: "2026-10-18T21:14:00.000Z",
    region: "NA",
    map: "Towers of Doom",
    gameMode: "Storm League",
    replayMetadata: {
      source: "synthetic_demo",
      build: 95289,
      durationSeconds: 1184,
      parserStatus: "synthetic",
    },
    players: [
      {
        playerId: "player-synthetic-nova",
        displayIdentifier: "SyntheticNova#1001",
        hero: "Nova",
        team: 1,
        result: "loss",
      },
      {
        playerId: "player-synthetic-raynor",
        displayIdentifier: "DemoRaynor#2002",
        hero: "Raynor",
        team: 2,
        result: "win",
      },
    ],
  },
  {
    id: "match-synthetic-002",
    externalMatchId: "DEMO-7A31-02",
    matchDate: "2026-10-22T19:42:00.000Z",
    region: "EU",
    map: "Infernal Shrines",
    gameMode: "Quick Match",
    replayMetadata: {
      source: "synthetic_demo",
      build: 95289,
      durationSeconds: 986,
      parserStatus: "synthetic",
    },
    players: [
      {
        playerId: "player-synthetic-valeera",
        displayIdentifier: "ExampleValeera#3003",
        hero: "Valeera",
        team: 1,
        result: "win",
      },
      {
        playerId: "player-synthetic-nova",
        displayIdentifier: "SyntheticNova#1001",
        hero: "Johanna",
        team: 2,
        result: "loss",
      },
    ],
  },
  {
    id: "match-synthetic-003",
    externalMatchId: "DEMO-7A31-03",
    matchDate: "2026-10-27T03:08:00.000Z",
    region: "KR",
    map: "Dragon Shire",
    gameMode: "ARAM",
    replayMetadata: {
      source: "synthetic_demo",
      build: 95289,
      durationSeconds: 721,
      parserStatus: "synthetic",
    },
    players: [
      {
        playerId: "player-synthetic-raynor",
        displayIdentifier: "DemoRaynor#2002",
        hero: "Valla",
        team: 1,
        result: "loss",
      },
      {
        playerId: "player-synthetic-lucio",
        displayIdentifier: "SampleLucio#4004",
        hero: "Lúcio",
        team: 2,
        result: "win",
      },
    ],
  },
  {
    id: "match-synthetic-004",
    matchDate: "2026-11-01T17:26:00.000Z",
    region: "NA",
    map: "Cursed Hollow",
    gameMode: "Storm League",
    replayMetadata: {
      source: "synthetic_demo",
      parserStatus: "metadata_only",
      limitation: "No reliable external match identifier was supplied.",
    },
    players: [
      {
        playerId: "player-synthetic-nova",
        displayIdentifier: "SyntheticNova#1001",
        hero: "Diablo",
        team: 1,
        result: "win",
      },
      {
        playerId: "player-synthetic-valeera",
        displayIdentifier: "ExampleValeera#3003",
        hero: "Abathur",
        team: 2,
        result: "loss",
      },
    ],
  },
];

export const demoSubmissions: Submission[] = [
  {
    id: "submission-demo-001",
    reference: "NX-DEMO-1042",
    createdAt: "2026-10-19T14:05:00.000Z",
    contributorId: "contributor-demo-a",
    region: "NA",
    categories: ["afk_non_participation", "griefing"],
    status: "in_review",
    description:
      "Synthetic record demonstrating a report with a replay and screenshot. No real player is represented.",
    observedFacts:
      "The recorded hero remains inside the allied Hall of Storms from 08:12 until 11:47 while the match continues.",
    evidenceDemonstrates:
      "The replay timeline and screenshot show the hero location and inactivity during that interval.",
    hypothesis:
      "The contributor interpreted the inactivity as deliberate. Intent cannot be established from this evidence alone.",
    playerIds: ["player-synthetic-nova"],
    matchIds: ["match-synthetic-001"],
    evidence: [
      evidence(
        "evidence-demo-001",
        "submission-demo-001",
        "replay",
        "synthetic-match-001.StormReplay",
        "a1",
        "match-synthetic-001",
      ),
      evidence(
        "evidence-demo-002",
        "submission-demo-001",
        "screenshot",
        "synthetic-timeline.png",
        "b2",
        "match-synthetic-001",
      ),
    ],
  },
  {
    id: "submission-demo-002",
    reference: "NX-DEMO-1047",
    createdAt: "2026-10-20T18:22:00.000Z",
    contributorId: "contributor-demo-b",
    region: "NA",
    categories: ["afk_non_participation"],
    status: "corroborated",
    description:
      "A second synthetic contributor referenced the same match, demonstrating match-level deduplication.",
    observedFacts:
      "The attached clip covers 09:00–10:20 and shows the same hero stationary in the Hall of Storms.",
    evidenceDemonstrates:
      "The clip independently preserves a shorter portion of the interval represented in the replay.",
    hypothesis:
      "No claim about motive is made. This corroborates the observed period of non-participation only.",
    playerIds: ["player-synthetic-nova"],
    matchIds: ["match-synthetic-001"],
    evidence: [
      evidence(
        "evidence-demo-003",
        "submission-demo-002",
        "video",
        "synthetic-clip.webm",
        "c3",
        "match-synthetic-001",
      ),
    ],
  },
  {
    id: "submission-demo-003",
    reference: "NX-DEMO-1051",
    createdAt: "2026-10-23T09:40:00.000Z",
    contributorId: "contributor-demo-c",
    region: "EU",
    categories: ["suspected_map_hacking"],
    status: "unverified",
    description:
      "Synthetic example of suspicious-looking reactions that must not be presented as proof.",
    observedFacts:
      "At 06:14 and 12:03, a hero changes path shortly before an unseen opponent enters the visible area.",
    evidenceDemonstrates:
      "The replay permits reviewers to inspect vision state, pathing, and surrounding context at both timestamps.",
    hypothesis:
      "The contributor suspects information unavailable through normal vision. Alternative explanations remain possible.",
    playerIds: ["player-synthetic-valeera"],
    matchIds: ["match-synthetic-002"],
    evidence: [
      evidence(
        "evidence-demo-004",
        "submission-demo-003",
        "replay",
        "synthetic-match-002.StormReplay",
        "d4",
        "match-synthetic-002",
      ),
      evidence(
        "evidence-demo-005",
        "submission-demo-003",
        "screenshot",
        "synthetic-vision-state.jpg",
        "e5",
        "match-synthetic-002",
      ),
    ],
  },
  {
    id: "submission-demo-004",
    reference: "NX-DEMO-1060",
    createdAt: "2026-10-28T12:16:00.000Z",
    contributorId: "contributor-demo-d",
    region: "KR",
    categories: ["intentional_feeding", "griefing"],
    status: "in_review",
    description:
      "Synthetic record showing repeated deaths. The record separates event counts from interpretation.",
    observedFacts:
      "The hero records four deaths between 03:40 and 07:10, each beyond allied structures.",
    evidenceDemonstrates:
      "The replay establishes positions, timing, available allies, and the resulting deaths.",
    hypothesis:
      "The contributor suspects intentional feeding. Review must consider skill, disconnection, and tactical context.",
    playerIds: ["player-synthetic-raynor"],
    matchIds: ["match-synthetic-003"],
    evidence: [
      evidence(
        "evidence-demo-006",
        "submission-demo-004",
        "replay",
        "synthetic-match-003.StormReplay",
        "f6",
        "match-synthetic-003",
      ),
    ],
  },
  {
    id: "submission-demo-005",
    reference: "NX-DEMO-1068",
    createdAt: "2026-11-02T08:54:00.000Z",
    contributorId: "contributor-demo-a",
    region: "NA",
    categories: ["suspected_smurf_stacking", "suspected_matchmaking_manipulation"],
    status: "unverified",
    description:
      "Synthetic party-pattern example. Party composition is documented without inferring account ownership.",
    observedFacts:
      "The same three-account party appears together in three contributor-supplied match references.",
    evidenceDemonstrates:
      "The supplied screenshots show the displayed party composition at queue and post-match screens.",
    hypothesis:
      "The contributor suspects coordinated matchmaking manipulation. The records do not establish control of any account.",
    playerIds: ["player-synthetic-nova", "player-synthetic-valeera"],
    matchIds: ["match-synthetic-004"],
    evidence: [
      evidence(
        "evidence-demo-007",
        "submission-demo-005",
        "screenshot",
        "synthetic-party-screen-1.png",
        "07",
        "match-synthetic-004",
      ),
      evidence(
        "evidence-demo-008",
        "submission-demo-005",
        "screenshot",
        "synthetic-party-screen-2.png",
        "08",
        "match-synthetic-004",
      ),
      evidence(
        "evidence-demo-009",
        "submission-demo-005",
        "external_url",
        "External evidence link",
        "09",
        "match-synthetic-004",
      ),
    ],
  },
];

const timelineFor = (playerId: string) =>
  demoSubmissions
    .filter((submission) => submission.playerIds.includes(playerId))
    .flatMap((submission) =>
      submission.matchIds.map((matchId) => {
        const match = demoMatches.find((item) => item.id === matchId)!;
        return {
          submissionId: submission.id,
          reference: submission.reference,
          matchId,
          matchDate: match.matchDate,
          submissionDate: submission.createdAt,
          categories: submission.categories,
          status: submission.status,
          evidenceKinds: submission.evidence.map((item) => item.kind),
          observedFacts: submission.observedFacts,
        };
      }),
    )
    .sort((a, b) => b.matchDate.localeCompare(a.matchDate));

const summarizePlayer = (
  id: string,
  normalizedIdentifier: string,
  displayIdentifier: string,
  region: ObservedPlayer["region"],
): ObservedPlayer => {
  const related = demoSubmissions.filter((submission) => submission.playerIds.includes(id));
  const timeline = timelineFor(id);
  const categories = [
    ...new Set(related.flatMap((submission) => submission.categories)),
  ] as IncidentCategory[];
  const allEvidence = related.flatMap((submission) => submission.evidence);

  return {
    id,
    normalizedIdentifier,
    displayIdentifier,
    region,
    createdAt: related.at(-1)?.createdAt ?? "2026-10-01T00:00:00.000Z",
    matchCount: new Set(timeline.map((item) => item.matchId)).size,
    contributorCount: new Set(related.map((submission) => submission.contributorId)).size,
    evidenceCounts: {
      replay: allEvidence.filter((item) => item.kind === "replay").length,
      screenshot: allEvidence.filter((item) => item.kind === "screenshot").length,
      video: allEvidence.filter((item) => item.kind === "video").length,
      external_url: allEvidence.filter((item) => item.kind === "external_url").length,
    },
    categories,
    timeline,
  };
};

export const demoPlayers: ObservedPlayer[] = [
  summarizePlayer(
    "player-synthetic-nova",
    "syntheticnova#1001",
    "SyntheticNova#1001",
    "NA",
  ),
  summarizePlayer(
    "player-synthetic-valeera",
    "examplevaleera#3003",
    "ExampleValeera#3003",
    "EU",
  ),
  summarizePlayer("player-synthetic-raynor", "demoraynor#2002", "DemoRaynor#2002", "KR"),
  summarizePlayer("player-synthetic-lucio", "samplelucio#4004", "SampleLucio#4004", "KR"),
];

export const submissionsOverTime = [
  { date: "Oct 6", submissions: 0, uniqueMatches: 0 },
  { date: "Oct 13", submissions: 0, uniqueMatches: 0 },
  { date: "Oct 20", submissions: 2, uniqueMatches: 1 },
  { date: "Oct 27", submissions: 1, uniqueMatches: 1 },
  { date: "Nov 3", submissions: 2, uniqueMatches: 2 },
  { date: "Nov 10", submissions: 0, uniqueMatches: 0 },
];

export const categoryDistribution = [
  { name: "AFK", value: 2 },
  { name: "Griefing", value: 2 },
  { name: "Feeding", value: 1 },
  { name: "Map hacking", value: 1 },
  { name: "Matchmaking", value: 1 },
  { name: "Smurf stacking", value: 1 },
];

export const regionDistribution = [
  { name: "NA", value: 3 },
  { name: "EU", value: 1 },
  { name: "KR", value: 1 },
  { name: "Other", value: 0 },
];

export const demoMetrics = {
  submissions: 5,
  uniqueMatches: 4,
  observedPlayers: 4,
  replays: 3,
  screenshots: 4,
  videos: 1,
  independentContributors: 4,
};

