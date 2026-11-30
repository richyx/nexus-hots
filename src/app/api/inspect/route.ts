import { constants } from "node:fs";
import { access, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join, parse } from "node:path";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";

import { MAX_FILE_SIZE_BYTES } from "@/lib/domain";
import { detectFileType } from "@/lib/file-validation";
import { createInspectionReport } from "@/lib/inspection";
import { consumeRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_PROCESS_OUTPUT_BYTES = 1024 * 1024;
const MAX_JSON_BYTES = 32 * 1024 * 1024;
const PARSER_TIMEOUT_MS = 45_000;

class InspectionApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function safeName(filename: string) {
  const normalized = filename.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-");
  return normalized.slice(0, 120) || "replay.StormReplay";
}

async function runParser(binary: string, replayPath: string, outputDirectory: string) {
  await access(binary, constants.X_OK).catch(() => {
    throw new InspectionApiError(
      "The configured HeroesDecode binary is missing or not executable.",
      "parser_not_configured",
      503,
    );
  });

  const environment: NodeJS.ProcessEnv = {
    NODE_ENV: process.env.NODE_ENV ?? "production",
  };
  for (const key of ["PATH", "HOME", "TMPDIR", "LANG", "LC_ALL"]) {
    if (process.env[key]) environment[key] = process.env[key];
  }

  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      binary,
      [
        "get-json",
        "--replay-path",
        replayPath,
        "--output-directory",
        outputDirectory,
        "--no-json-display",
        "--keep-game-events",
        "false",
      ],
      {
        cwd: outputDirectory,
        env: environment,
        shell: false,
        stdio: "pipe",
      },
    );
    child.stdin.end();

    let outputBytes = 0;
    let stderr = "";
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve();
    };

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(
        new InspectionApiError(
          "Replay parsing exceeded the 45 second limit.",
          "parser_timeout",
          422,
        ),
      );
    }, PARSER_TIMEOUT_MS);

    child.stdout.on("data", (chunk: Buffer) => {
      outputBytes += chunk.length;
      if (outputBytes > MAX_PROCESS_OUTPUT_BYTES) {
        child.kill("SIGKILL");
        finish(
          new InspectionApiError(
            "Replay parser produced excessive console output.",
            "parser_output_limit",
            422,
          ),
        );
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < MAX_PROCESS_OUTPUT_BYTES) stderr += chunk.toString("utf8");
    });
    child.on("error", () => {
      finish(
        new InspectionApiError(
          "Replay parser could not be started.",
          "parser_start_failed",
          503,
        ),
      );
    });
    child.on("close", (code) => {
      if (settled) return;
      if (code !== 0) {
        finish(
          new InspectionApiError(
            stderr.includes("Incomplete")
              ? "The replay is incomplete and cannot be inspected reliably."
              : "The replay could not be decoded by the configured parser.",
            "unsupported_or_invalid_replay",
            422,
          ),
        );
        return;
      }
      finish();
    });
  });
}

export async function POST(request: Request) {
  const productionInspectionEnabled =
    process.env.NODE_ENV !== "production" ||
    process.env.INSPECTION_API_ENABLED === "true";
  if (!productionInspectionEnabled) {
    return Response.json(
      {
        error:
          "Hosted replay inspection is disabled until a sandboxed worker is configured. Use the synthetic demo.",
        code: "inspection_disabled",
      },
      { status: 503 },
    );
  }

  if (process.env.NODE_ENV === "production") {
    if (!isSupabaseConfigured()) {
      return Response.json(
        { error: "Production inspection rate limiting is not configured.", code: "rate_limit_unavailable" },
        { status: 503 },
      );
    }
    const rateLimit = await consumeRateLimit(request, "inspection", 4, 60 * 60);
    if (rateLimit.unavailable) {
      return Response.json(
        { error: "Inspection protection is not configured.", code: "rate_limit_unavailable" },
        { status: 503 },
      );
    }
    if (!rateLimit.allowed) {
      return Response.json(
        { error: "Inspection limit reached. Try again later.", code: "rate_limited" },
        { status: 429, headers: { "retry-after": "3600" } },
      );
    }
  }

  const parserBinary = process.env.HEROES_DECODE_BIN;
  if (!parserBinary) {
    return Response.json(
      {
        error:
          "Replay inspection is not configured on this server. Set HEROES_DECODE_BIN or use the synthetic demo.",
        code: "parser_not_configured",
      },
      { status: 503 },
    );
  }

  let workingDirectory: string | undefined;
  try {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE_BYTES + 1024 * 1024) {
      throw new InspectionApiError(
        "Inspection request exceeds the 50 MB replay limit.",
        "request_too_large",
        413,
      );
    }
    const formData = await request.formData();
    const replay = formData.get("replay");
    if (!(replay instanceof File)) {
      throw new InspectionApiError("Choose a StormReplay file.", "missing_replay", 400);
    }
    if (replay.size <= 0 || replay.size > MAX_FILE_SIZE_BYTES) {
      throw new InspectionApiError(
        "Replay files must be between 1 byte and 50 MB.",
        "invalid_file_size",
        413,
      );
    }

    const bytes = new Uint8Array(await replay.arrayBuffer());
    const detected = detectFileType(bytes.subarray(0, 32), replay.name);
    if (detected?.kind !== "replay") {
      throw new InspectionApiError(
        "The file does not have a StormReplay MPQ signature.",
        "invalid_replay_signature",
        400,
      );
    }

    const checksum = createHash("sha256").update(bytes).digest("hex");
    workingDirectory = await mkdtemp(join(tmpdir(), "nexus-inspect-"));
    const filename = `${randomUUID()}-${safeName(replay.name)}`;
    const replayPath = join(workingDirectory, filename);
    await writeFile(replayPath, bytes, { flag: "wx", mode: 0o600 });
    await runParser(parserBinary, replayPath, workingDirectory);

    const outputPath = join(workingDirectory, `${parse(filename).name}.json`);
    const outputStats = await stat(outputPath).catch(() => null);
    if (!outputStats || outputStats.size <= 0 || outputStats.size > MAX_JSON_BYTES) {
      throw new InspectionApiError(
        "Replay parser did not return a bounded report.",
        "invalid_parser_output",
        422,
      );
    }

    const parsed = JSON.parse(await readFile(outputPath, "utf8")) as unknown;
    const report = createInspectionReport(parsed, {
      filename: replay.name,
      checksum,
    }, process.env.HEROES_DECODE_VERSION ?? "configured binary");
    return Response.json(report, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof InspectionApiError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.status, headers: { "cache-control": "no-store" } },
      );
    }
    console.error("Replay inspection failed", error);
    return Response.json(
      { error: "Replay inspection failed safely.", code: "inspection_failed" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  } finally {
    if (workingDirectory) {
      await rm(workingDirectory, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

