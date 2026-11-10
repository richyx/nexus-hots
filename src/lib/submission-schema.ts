import { z } from "zod";

import { INCIDENT_CATEGORIES, REGIONS } from "@/lib/domain";

export const attachmentManifestSchema = z.object({
  storagePath: z.string().min(1).max(512),
  originalFilename: z.string().min(1).max(255),
  detectedMime: z.string().min(1).max(128),
  fileSize: z.number().int().positive(),
  checksum: z.string().regex(/^[a-f0-9]{64}$/),
  kind: z.enum(["replay", "screenshot", "video"]),
  description: z.string().max(500).optional(),
});

export const submissionSchema = z.object({
  playerIdentifier: z
    .string()
    .trim()
    .min(2, "Enter the displayed player name or BattleTag.")
    .max(80),
  region: z.enum(REGIONS),
  partyInformation: z.string().trim().max(1000).optional().default(""),
  matchDate: z.string().min(8, "Choose the approximate match date.").max(32),
  approximateTime: z.string().max(16).optional().default(""),
  externalMatchId: z.string().trim().max(120).optional().default(""),
  gameMode: z.string().trim().min(2, "Enter the game mode.").max(80),
  map: z.string().trim().min(2, "Enter the map.").max(100),
  heroes: z.string().trim().max(500).optional().default(""),
  categories: z
    .array(z.enum(INCIDENT_CATEGORIES))
    .min(1, "Choose at least one submission topic.")
    .max(9),
  description: z
    .string()
    .trim()
    .min(30, "Provide at least 30 characters of incident context.")
    .max(6000),
  observedFacts: z
    .string()
    .trim()
    .min(20, "Describe the directly observed behavior in at least 20 characters.")
    .max(4000),
  evidenceDemonstrates: z
    .string()
    .trim()
    .min(20, "Explain what a reviewer can verify from the evidence.")
    .max(4000),
  hypothesis: z.string().trim().max(4000).optional().default(""),
  timestamps: z.string().trim().max(2000).optional().default(""),
  externalUrls: z
    .array(
      z
        .url()
        .max(2000)
        .refine((url) => ["http:", "https:"].includes(new URL(url).protocol), {
          message: "Only http and https evidence URLs are allowed.",
        }),
    )
    .max(8)
    .default([]),
  submitterAlias: z.string().trim().max(80).optional().default(""),
  attachments: z.array(attachmentManifestSchema).max(8).default([]),
  privacyAcknowledged: z.boolean().refine(Boolean, {
    message: "You must acknowledge the evidence privacy terms.",
  }),
  unverifiedAcknowledged: z.boolean().refine(Boolean, {
    message: "You must acknowledge that the submission is unverified.",
  }),
  website: z.string().max(0).optional().default(""),
});

export type SubmissionInput = z.infer<typeof submissionSchema>;
export type SubmissionFormInput = z.input<typeof submissionSchema>;

