import {
  MAX_FILE_SIZE_BYTES,
  type EvidenceKind,
} from "@/lib/domain";

export interface FileValidationResult {
  valid: boolean;
  kind?: Exclude<EvidenceKind, "external_url">;
  detectedMime?: string;
  error?: string;
}

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, index) => bytes[offset + index] === byte);

export function detectFileType(
  bytes: Uint8Array,
  filename: string,
): Pick<FileValidationResult, "kind" | "detectedMime"> | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { kind: "screenshot", detectedMime: "image/png" };
  }

  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return { kind: "screenshot", detectedMime: "image/jpeg" };
  }

  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4)) {
    return { kind: "video", detectedMime: "video/mp4" };
  }

  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { kind: "video", detectedMime: "video/webm" };
  }

  // StormReplay files start with the MPQ user-data header (0x1b). A generic
  // MPQ archive header (0x1a) is not enough to classify a file as a replay.
  if (startsWith(bytes, [0x4d, 0x50, 0x51, 0x1b])) {
    return { kind: "replay", detectedMime: "application/x-stormreplay" };
  }

  // Keep the extension only as an error hint; it never makes a file valid.
  if (filename.toLowerCase().endsWith(".stormreplay")) return null;
  return null;
}

export async function validateEvidenceFile(file: File): Promise<FileValidationResult> {
  if (file.size === 0) return { valid: false, error: "The file is empty." };
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: "The file exceeds the 50 MB upload limit." };
  }

  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const detected = detectFileType(bytes, file.name);

  if (!detected) {
    return {
      valid: false,
      error:
        "The file signature is not a supported StormReplay, PNG, JPEG, MP4, or WebM format.",
    };
  }

  if (file.type && file.type !== "application/octet-stream") {
    const acceptedBrowserTypes: Record<NonNullable<typeof detected.kind>, string[]> = {
      replay: ["application/x-stormreplay"],
      screenshot:
        detected.detectedMime === "image/png" ? ["image/png"] : ["image/jpeg"],
      video: detected.detectedMime === "video/mp4" ? ["video/mp4"] : ["video/webm"],
    };

    if (!acceptedBrowserTypes[detected.kind!].includes(file.type)) {
      return {
        valid: false,
        error: `The browser-reported type (${file.type}) conflicts with the file signature.`,
      };
    }
  }

  return { valid: true, ...detected };
}

export async function sha256(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

