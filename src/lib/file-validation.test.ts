import { describe, expect, it } from "vitest";

import { detectFileType, validateEvidenceFile } from "@/lib/file-validation";

describe("evidence file validation", () => {
  it("detects a StormReplay from its MPQ signature", () => {
    const result = detectFileType(
      new Uint8Array([0x4d, 0x50, 0x51, 0x1b, 0, 0, 0, 0]),
      "match.StormReplay",
    );

    expect(result).toEqual({
      kind: "replay",
      detectedMime: "application/x-stormreplay",
    });
  });

  it("does not trust a StormReplay extension without an MPQ signature", async () => {
    const file = new File(["not an archive"], "match.StormReplay", {
      type: "application/octet-stream",
    });

    const result = await validateEvidenceFile(file);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/file signature/i);
  });

  it("does not classify a generic MPQ archive as a StormReplay", () => {
    const result = detectFileType(
      new Uint8Array([0x4d, 0x50, 0x51, 0x1a, 0, 0, 0, 0]),
      "generic.mpq",
    );

    expect(result).toBeNull();
  });

  it("detects PNG content from magic bytes", async () => {
    const file = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])],
      "capture.png",
      { type: "image/png" },
    );

    const result = await validateEvidenceFile(file);
    expect(result).toMatchObject({
      valid: true,
      kind: "screenshot",
      detectedMime: "image/png",
    });
  });

  it("rejects a browser MIME type that conflicts with the file signature", async () => {
    const file = new File(
      [new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])],
      "capture.jpg",
      { type: "video/mp4" },
    );

    const result = await validateEvidenceFile(file);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/conflicts/i);
  });
});

