export const REGIONS = ["NA", "EU", "KR", "Other"] as const;
export type Region = (typeof REGIONS)[number];

export const INCIDENT_CATEGORIES = [
  "afk_non_participation",
  "intentional_feeding",
  "griefing",
  "suspected_boosting",
  "suspected_account_market",
  "suspected_smurf_stacking",
  "suspected_matchmaking_manipulation",
  "suspected_map_hacking",
  "other",
] as const;

export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const INCIDENT_LABELS: Record<IncidentCategory, string> = {
  afk_non_participation: "AFK / non-participation",
  intentional_feeding: "Intentional feeding",
  griefing: "Griefing / disruptive behavior",
  suspected_boosting: "Suspected account boosting",
  suspected_account_market: "Suspected account buying or selling",
  suspected_smurf_stacking: "Suspected smurf stacking",
  suspected_matchmaking_manipulation: "Suspected matchmaking manipulation",
  suspected_map_hacking: "Suspected map hacking",
  other: "Other",
};

export const SUBMISSION_STATUSES = [
  "unverified",
  "in_review",
  "corroborated",
  "closed",
] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const STATUS_LABELS: Record<SubmissionStatus, string> = {
  unverified: "Unverified",
  in_review: "In review",
  corroborated: "Corroborated evidence",
  closed: "Closed",
};

export type EvidenceKind = "replay" | "screenshot" | "video" | "external_url";

export interface EvidenceFile {
  id: string;
  submissionId: string;
  matchId?: string;
  kind: EvidenceKind;
  filename: string;
  size: number;
  checksum: string;
  description?: string;
  validationStatus: "pending" | "valid" | "invalid" | "duplicate";
  createdAt: string;
}

export interface MatchRecord {
  id: string;
  externalMatchId?: string;
  matchDate: string;
  region: Region;
  map: string;
  gameMode: string;
  players: Array<{
    playerId: string;
    displayIdentifier: string;
    hero: string;
    team: 1 | 2;
    result: "win" | "loss" | "unknown";
  }>;
  replayMetadata?: Record<string, unknown>;
}

export interface Submission {
  id: string;
  reference: string;
  createdAt: string;
  contributorId: string;
  region: Region;
  categories: IncidentCategory[];
  status: SubmissionStatus;
  description: string;
  observedFacts: string;
  evidenceDemonstrates: string;
  hypothesis: string;
  playerIds: string[];
  matchIds: string[];
  evidence: EvidenceFile[];
}

export interface PlayerTimelineItem {
  submissionId: string;
  reference: string;
  matchId: string;
  matchDate: string;
  submissionDate: string;
  categories: IncidentCategory[];
  status: SubmissionStatus;
  evidenceKinds: EvidenceKind[];
  observedFacts: string;
}

export interface ObservedPlayer {
  id: string;
  normalizedIdentifier: string;
  displayIdentifier: string;
  region: Region;
  createdAt: string;
  matchCount: number;
  contributorCount: number;
  evidenceCounts: Partial<Record<EvidenceKind, number>>;
  categories: IncidentCategory[];
  timeline: PlayerTimelineItem[];
}

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const MAX_FILES_PER_SUBMISSION = 8;

export const ALLOWED_FILE_TYPES = {
  replay: {
    extensions: [".stormreplay"],
    mimeTypes: ["application/octet-stream", "application/x-stormreplay"],
  },
  screenshot: {
    extensions: [".png", ".jpg", ".jpeg"],
    mimeTypes: ["image/png", "image/jpeg"],
  },
  video: {
    extensions: [".mp4", ".webm"],
    mimeTypes: ["video/mp4", "video/webm"],
  },
} as const;

export function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const unit = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** unit).toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

