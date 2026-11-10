import "server-only";

import { createHash } from "node:crypto";

import { demoMatches, demoPlayers, demoSubmissions } from "@/lib/demo-data";
import type {
  EvidenceFile,
  EvidenceKind,
  IncidentCategory,
  MatchRecord,
  ObservedPlayer,
  Region,
  Submission,
  SubmissionStatus,
} from "@/lib/domain";
import {
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export interface RepositorySnapshot {
  submissions: Submission[];
  matches: MatchRecord[];
  players: ObservedPlayer[];
  source: "supabase" | "demo";
}

interface EvidenceRow {
  id: string;
  match_id: string | null;
  storage_path: string | null;
  external_url: string | null;
  original_filename: string;
  file_type: string;
  evidence_kind: EvidenceKind;
  file_size: number;
  checksum: string | null;
  description: string | null;
  validation_status: EvidenceFile["validationStatus"];
  created_at: string;
}

interface PlayerRow {
  id: string;
  normalized_identifier: string;
  display_identifier: string;
  region: Region;
  created_at: string;
}

interface SubmissionRow {
  id: string;
  public_reference: string;
  created_at: string;
  submitter_id: string | null;
  source_ip_hash: string | null;
  region: Region;
  incident_categories: IncidentCategory[];
  description: string;
  observed_facts: string;
  evidence_basis: string;
  hypothesis: string | null;
  status: SubmissionStatus;
  submission_players: Array<{
    observed_player_id: string;
    observed_players: PlayerRow | PlayerRow[] | null;
  }>;
  submission_matches: Array<{ match_id: string }>;
  evidence_files: EvidenceRow[];
}

interface MatchRow {
  id: string;
  external_match_id: string | null;
  match_date: string;
  region: Region;
  map: string;
  game_mode: string;
  replay_metadata: Record<string, unknown>;
  match_players: Array<{
    observed_player_id: string;
    hero: string | null;
    team: 1 | 2 | null;
    result: "win" | "loss" | "unknown" | null;
    observed_players: PlayerRow | PlayerRow[] | null;
  }>;
}

const first = <T,>(value: T | T[] | null) => (Array.isArray(value) ? value[0] : value);

function privateContributorKey(row: SubmissionRow, index: number) {
  const source = row.submitter_id || row.source_ip_hash || `submission-${row.id}-${index}`;
  const salt = process.env.CONTRIBUTOR_HASH_SALT || "nexus-local-development";
  return `contributor-${createHash("sha256").update(`${salt}:${source}`).digest("hex").slice(0, 12)}`;
}

export async function getRepositorySnapshot(): Promise<RepositorySnapshot> {
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  if (!isSupabaseConfigured() || demoMode) {
    return {
      submissions: demoSubmissions,
      matches: demoMatches,
      players: demoPlayers,
      source: "demo",
    };
  }

  const supabase = await createServerSupabaseClient();
  const [submissionResult, matchResult, playerResult] = await Promise.all([
    supabase
      .from("submissions")
      .select(
        `
          id,
          public_reference,
          created_at,
          submitter_id,
          source_ip_hash,
          region,
          incident_categories,
          description,
          observed_facts,
          evidence_basis,
          hypothesis,
          status,
          submission_players (
            observed_player_id,
            observed_players (
              id,
              normalized_identifier,
              display_identifier,
              region,
              created_at
            )
          ),
          submission_matches (match_id),
          evidence_files (
            id,
            match_id,
            storage_path,
            external_url,
            original_filename,
            file_type,
            evidence_kind,
            file_size,
            checksum,
            description,
            validation_status,
            created_at
          )
        `,
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("matches")
      .select(
        `
          id,
          external_match_id,
          match_date,
          region,
          map,
          game_mode,
          replay_metadata,
          match_players (
            observed_player_id,
            hero,
            team,
            result,
            observed_players (
              id,
              normalized_identifier,
              display_identifier,
              region,
              created_at
            )
          )
        `,
      )
      .order("match_date", { ascending: false }),
    supabase
      .from("observed_players")
      .select("id, normalized_identifier, display_identifier, region, created_at"),
  ]);

  const error = submissionResult.error || matchResult.error || playerResult.error;
  if (error) throw new Error(`Supabase repository query failed: ${error.message}`);

  const submissionRows = (submissionResult.data ?? []) as unknown as SubmissionRow[];
  const matchRows = (matchResult.data ?? []) as unknown as MatchRow[];
  const playerRows = (playerResult.data ?? []) as unknown as PlayerRow[];

  const submissions: Submission[] = submissionRows.map((row, index) => ({
    id: row.id,
    reference: row.public_reference,
    createdAt: row.created_at,
    contributorId: privateContributorKey(row, index),
    region: row.region,
    categories: row.incident_categories,
    status: row.status,
    description: row.description,
    observedFacts: row.observed_facts,
    evidenceDemonstrates: row.evidence_basis,
    hypothesis: row.hypothesis ?? "",
    playerIds: row.submission_players.map((item) => item.observed_player_id),
    matchIds: row.submission_matches.map((item) => item.match_id),
    evidence: row.evidence_files.map((file) => ({
      id: file.id,
      submissionId: row.id,
      matchId: file.match_id ?? undefined,
      kind: file.evidence_kind,
      filename: file.original_filename,
      size: file.file_size,
      checksum: file.checksum ?? "",
      description: file.description ?? undefined,
      validationStatus: file.validation_status,
      createdAt: file.created_at,
    })),
  }));

  const matches: MatchRecord[] = matchRows.map((row) => ({
    id: row.id,
    externalMatchId: row.external_match_id ?? undefined,
    matchDate: row.match_date,
    region: row.region,
    map: row.map,
    gameMode: row.game_mode,
    replayMetadata: row.replay_metadata,
    players: row.match_players.flatMap((item) => {
      const player = first(item.observed_players);
      if (!player) return [];
      return [
        {
          playerId: item.observed_player_id,
          displayIdentifier: player.display_identifier,
          hero: item.hero ?? "Unknown",
          team: item.team ?? 1,
          result: item.result === "win" || item.result === "loss" ? item.result : "unknown",
        },
      ];
    }),
  }));

  const matchById = new Map(matches.map((match) => [match.id, match]));
  const players: ObservedPlayer[] = playerRows.map((player) => {
    const related = submissions.filter((submission) => submission.playerIds.includes(player.id));
    const timeline = related
      .flatMap((submission) =>
        submission.matchIds.map((matchId) => ({
          submissionId: submission.id,
          reference: submission.reference,
          matchId,
          matchDate: matchById.get(matchId)?.matchDate ?? submission.createdAt,
          submissionDate: submission.createdAt,
          categories: submission.categories,
          status: submission.status,
          evidenceKinds: submission.evidence.map((file) => file.kind),
          observedFacts: submission.observedFacts,
        })),
      )
      .sort((a, b) => b.matchDate.localeCompare(a.matchDate));
    const evidence = related.flatMap((submission) => submission.evidence);

    return {
      id: player.id,
      normalizedIdentifier: player.normalized_identifier,
      displayIdentifier: player.display_identifier,
      region: player.region,
      createdAt: player.created_at,
      matchCount: new Set(timeline.map((item) => item.matchId)).size,
      contributorCount: new Set(related.map((submission) => submission.contributorId)).size,
      evidenceCounts: {
        replay: evidence.filter((item) => item.kind === "replay").length,
        screenshot: evidence.filter((item) => item.kind === "screenshot").length,
        video: evidence.filter((item) => item.kind === "video").length,
        external_url: evidence.filter((item) => item.kind === "external_url").length,
      },
      categories: [
        ...new Set(related.flatMap((submission) => submission.categories)),
      ] as IncidentCategory[],
      timeline,
    };
  });

  return { submissions, matches, players, source: "supabase" };
}

