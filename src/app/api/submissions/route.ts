import { z } from "zod";

import { consumeRateLimit } from "@/lib/rate-limit";
import { submissionSchema } from "@/lib/submission-schema";
import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
    return Response.json(
      { error: "Live evidence persistence is disabled in demo mode." },
      { status: 503 },
    );
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase persistence is not configured." }, { status: 503 });
  }

  const rateLimit = await consumeRateLimit(request, "submission", 8, 60 * 60);
  if (rateLimit.unavailable) {
    return Response.json(
      { error: "Submission protection is not configured for this deployment." },
      { status: 503 },
    );
  }
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Submission limit reached. Try again later." },
      { status: 429, headers: { "retry-after": "3600" } },
    );
  }

  try {
    const rawBody = (await request.json()) as Record<string, unknown>;

    // Quietly absorb bot traffic that fills the hidden honeypot field.
    if (typeof rawBody.website === "string" && rawBody.website.length > 0) {
      return Response.json({ reference: "NX-RECEIVED" }, { status: 202 });
    }

    const payload = submissionSchema.parse(rawBody);
    const admin = createAdminClient();
    const paths = payload.attachments.map((attachment) => attachment.storagePath);

    if (paths.length > 0) {
      const { data: sessions, error: sessionError } = await admin
        .from("upload_sessions")
        .select(
          "storage_path, original_filename, detected_mime, evidence_kind, file_size, checksum, ip_hash",
        )
        .in("storage_path", paths)
        .eq("finalized", false)
        .gt("expires_at", new Date().toISOString());
      if (sessionError) throw sessionError;

      if (!sessions || sessions.length !== paths.length) {
        return Response.json(
          { error: "One or more upload authorizations are missing or expired." },
          { status: 400 },
        );
      }

      const sessionByPath = new Map(sessions.map((session) => [session.storage_path, session]));
      for (const attachment of payload.attachments) {
        const session = sessionByPath.get(attachment.storagePath);
        if (
          !session ||
          session.checksum !== attachment.checksum ||
          session.file_size !== attachment.fileSize ||
          session.evidence_kind !== attachment.kind ||
          session.detected_mime !== attachment.detectedMime ||
          session.original_filename !== attachment.originalFilename ||
          session.ip_hash !== rateLimit.ipHash
        ) {
          return Response.json(
            { error: "Uploaded file metadata does not match its authorization." },
            { status: 400 },
          );
        }

        const bucket = process.env.EVIDENCE_BUCKET || "evidence-private";
        const { data: objectInfo, error: infoError } = await admin.storage
          .from(bucket)
          .info(attachment.storagePath);
        if (infoError) {
          return Response.json(
            { error: `Uploaded object was not found: ${attachment.originalFilename}` },
            { status: 400 },
          );
        }
        if (objectInfo.size !== attachment.fileSize) {
          return Response.json(
            { error: `Uploaded object size does not match: ${attachment.originalFilename}` },
            { status: 400 },
          );
        }
      }
    }

    const { data, error } = await admin.rpc("finalize_evidence_submission", {
      p_payload: payload,
      p_ip_hash: rateLimit.ipHash,
    });
    if (error) throw error;

    const result = data as { reference?: string } | null;
    if (!result?.reference) throw new Error("Submission function returned no reference.");

    return Response.json(result, {
      status: 201,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Submission validation failed.", details: error.flatten() },
        { status: 400 },
      );
    }
    console.error("Submission persistence failed", error);
    return Response.json({ error: "The evidence record could not be saved." }, { status: 500 });
  }
}

