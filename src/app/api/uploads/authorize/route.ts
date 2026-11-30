import { randomUUID } from "node:crypto";
import { z } from "zod";

import { MAX_FILE_SIZE_BYTES } from "@/lib/domain";
import { detectFileType } from "@/lib/file-validation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

const requestSchema = z.object({
  filename: z.string().min(1).max(255),
  fileSize: z.number().int().positive().max(MAX_FILE_SIZE_BYTES),
  browserMime: z.string().max(128),
  detectedMime: z.string().max(128),
  kind: z.enum(["replay", "screenshot", "video"]),
  checksum: z.string().regex(/^[a-f0-9]{64}$/),
  headerBase64: z.string().min(4).max(256),
});

const safeFilename = (filename: string) => {
  const normalized = filename.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-");
  return normalized.slice(0, 180) || "evidence.bin";
};

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
    return Response.json(
      { error: "Live evidence uploads are disabled in demo mode." },
      { status: 503 },
    );
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase storage is not configured." }, { status: 503 });
  }

  const rateLimit = await consumeRateLimit(request, "upload", 24, 60 * 60);
  if (rateLimit.unavailable) {
    return Response.json(
      { error: "Upload protection is not configured for this deployment." },
      { status: 503 },
    );
  }
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Upload limit reached. Try again later." },
      { status: 429, headers: { "retry-after": "3600" } },
    );
  }

  try {
    const body = requestSchema.parse(await request.json());
    const header = new Uint8Array(Buffer.from(body.headerBase64, "base64"));
    const detected = detectFileType(header, body.filename);

    if (
      !detected ||
      detected.kind !== body.kind ||
      detected.detectedMime !== body.detectedMime
    ) {
      return Response.json(
        { error: "The file signature does not match the declared evidence type." },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    const { data: duplicate, error: duplicateError } = await admin
      .from("evidence_files")
      .select("id")
      .eq("checksum", body.checksum)
      .limit(1)
      .maybeSingle();

    if (duplicateError) throw duplicateError;
    if (duplicate) {
      return Response.json(
        { error: "This exact file already exists in the evidence repository." },
        { status: 409 },
      );
    }

    const bucket = process.env.EVIDENCE_BUCKET || "evidence-private";
    const { data: existingSession, error: existingSessionError } = await admin
      .from("upload_sessions")
      .select("id, storage_path, ip_hash, expires_at")
      .eq("checksum", body.checksum)
      .eq("finalized", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existingSessionError) throw existingSessionError;

    if (existingSession) {
      const expired = new Date(existingSession.expires_at).getTime() <= Date.now();
      if (!expired && existingSession.ip_hash !== rateLimit.ipHash) {
        return Response.json(
          { error: "This file already has an active upload authorization." },
          { status: 409 },
        );
      }

      // A same-source retry replaces its abandoned object/session. This keeps
      // interrupted uploads recoverable without allowing cross-source takeover.
      await admin.storage.from(bucket).remove([existingSession.storage_path]);
      const { error: cleanupError } = await admin
        .from("upload_sessions")
        .delete()
        .eq("id", existingSession.id)
        .eq("finalized", false);
      if (cleanupError) throw cleanupError;
    }

    const storagePath = `incoming/${new Date().toISOString().slice(0, 10)}/${randomUUID()}/${safeFilename(body.filename)}`;
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const { error: sessionError } = await admin.from("upload_sessions").insert({
      storage_path: storagePath,
      original_filename: body.filename,
      detected_mime: body.detectedMime,
      evidence_kind: body.kind,
      file_size: body.fileSize,
      checksum: body.checksum,
      ip_hash: rateLimit.ipHash,
      expires_at: expiresAt,
    });
    if (sessionError?.code === "23505") {
      return Response.json(
        { error: "This file already has an active upload authorization." },
        { status: 409 },
      );
    }
    if (sessionError) throw sessionError;

    const { data, error } = await admin.storage
      .from(bucket)
      .createSignedUploadUrl(storagePath, { upsert: false });
    if (error) {
      await admin.from("upload_sessions").delete().eq("storage_path", storagePath);
      throw error;
    }

    return Response.json(
      {
        signedUrl: data.signedUrl,
        storagePath,
        expiresAt,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Invalid upload metadata.", details: error.flatten() },
        { status: 400 },
      );
    }
    console.error("Upload authorization failed", error);
    return Response.json({ error: "Upload authorization failed." }, { status: 500 });
  }
}

