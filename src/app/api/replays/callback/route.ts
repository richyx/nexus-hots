import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

const playerSchema = z.object({
  display_name: z.string().max(256).nullable(),
  hero: z.string().max(256).nullable(),
  team: z.number().int().min(1).max(2).nullable(),
  result: z.enum(["win", "loss"]).nullable(),
  toon_handle: z.string().max(256).nullable(),
  region_code: z.number().int().nullable(),
  is_observer: z.boolean(),
  control: z.number().int().nullable(),
});

const completeResultSchema = z.object({
  status: z.literal("complete"),
  file: z.object({
    filename: z.string().max(255),
    size: z.number().int().positive(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  parser: z.object({
    name: z.string().max(100),
    version: z.string().max(64),
    base_build: z.number().int(),
  }),
  replay_version: z.object({
    major: z.number().int().nullable(),
    minor: z.number().int().nullable(),
    revision: z.number().int().nullable(),
    build: z.number().int().nullable(),
    base_build: z.number().int(),
    elapsed_game_loops: z.number().int().nonnegative().nullable(),
  }),
  match: z.object({
    date_utc_raw: z.string().max(32).regex(/^\d+$/).nullable(),
    date_utc: z.string().max(64).nullable(),
    map: z.string().max(256).nullable(),
    game_mode: z.string().max(256).nullable(),
    duration_seconds: z.number().nullable(),
  }),
  players: z.array(playerSchema).max(20),
  limitations: z.array(z.string().max(1000)).max(20),
});

const failedResultSchema = z.object({
  status: z.literal("failed"),
  error: z.object({
    code: z.string().max(80),
    message: z.string().max(1000),
  }),
});

const callbackSchema = z.object({
  evidenceFileId: z.uuid(),
  result: z.discriminatedUnion("status", [completeResultSchema, failedResultSchema]),
});

function validBearer(request: Request) {
  const expected = process.env.REPLAY_PROCESSOR_WEBHOOK_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return (
    expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes)
  );
}

export async function POST(request: Request) {
  if (!validBearer(request)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    const payload = callbackSchema.parse(await request.json());
    const admin = createAdminClient();
    const { data: evidence, error: evidenceError } = await admin
      .from("evidence_files")
      .select("id, match_id, checksum, evidence_kind")
      .eq("id", payload.evidenceFileId)
      .single();
    if (evidenceError || !evidence) {
      return Response.json({ error: "Evidence file was not found." }, { status: 404 });
    }
    if (evidence.evidence_kind !== "replay") {
      return Response.json({ error: "Evidence file is not a replay." }, { status: 400 });
    }

    if (payload.result.status === "failed") {
      const parserStatus =
        payload.result.error.code === "unsupported_build" ? "unsupported" : "failed";
      const { error } = await admin
        .from("evidence_files")
        .update({
          parser_status: parserStatus,
          parser_error: payload.result.error.message,
        })
        .eq("id", evidence.id);
      if (error) throw error;
    } else {
      if (payload.result.file.sha256 !== evidence.checksum) {
        return Response.json(
          { error: "Worker checksum does not match the preserved original." },
          { status: 409 },
        );
      }

      const { error: fileError } = await admin
        .from("evidence_files")
        .update({
          validation_status: "valid",
          parser_status: "complete",
          parser_error: null,
        })
        .eq("id", evidence.id);
      if (fileError) throw fileError;

      if (evidence.match_id) {
        const { data: currentMatch, error: currentMatchError } = await admin
          .from("matches")
          .select("replay_metadata")
          .eq("id", evidence.match_id)
          .single();
        if (currentMatchError) throw currentMatchError;
        const existingMetadata =
          currentMatch.replay_metadata &&
          typeof currentMatch.replay_metadata === "object" &&
          !Array.isArray(currentMatch.replay_metadata)
            ? currentMatch.replay_metadata
            : {};
        const { error: matchError } = await admin
          .from("matches")
          .update({
            replay_metadata: {
              ...existingMetadata,
              parser_status: "complete",
              worker: payload.result,
            },
          })
          .eq("id", evidence.match_id);
        if (matchError) throw matchError;
      }
    }

    const { error: auditError } = await admin.from("audit_events").insert({
      action: `replay.${payload.result.status}`,
      target_type: "evidence_file",
      target_id: evidence.id,
      metadata:
        payload.result.status === "complete"
          ? {
              parser: payload.result.parser,
              player_count: payload.result.players.length,
            }
          : { error_code: payload.result.error.code },
    });
    if (auditError) throw auditError;

    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Invalid replay worker payload.", details: error.flatten() },
        { status: 400 },
      );
    }
    console.error("Replay callback failed", error);
    return Response.json({ error: "Replay callback could not be applied." }, { status: 500 });
  }
}

