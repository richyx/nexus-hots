"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileArchive,
  FileVideo,
  ImageIcon,
  Link2,
  LoaderCircle,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  INCIDENT_CATEGORIES,
  INCIDENT_LABELS,
  MAX_FILES_PER_SUBMISSION,
  REGIONS,
  formatBytes,
  type EvidenceKind,
} from "@/lib/domain";
import { sha256, validateEvidenceFile } from "@/lib/file-validation";
import {
  submissionSchema,
  type SubmissionFormInput,
  type SubmissionInput,
} from "@/lib/submission-schema";
import { cn } from "@/lib/utils";

type UploadStatus = "validating" | "ready" | "authorizing" | "uploading" | "uploaded" | "error";

interface PendingFile {
  id: string;
  file: File;
  status: UploadStatus;
  progress: number;
  kind?: Exclude<EvidenceKind, "external_url">;
  detectedMime?: string;
  checksum?: string;
  storagePath?: string;
  error?: string;
}

interface AuthorizedUpload {
  signedUrl: string;
  storagePath: string;
}

const fieldClass =
  "h-10 border-white/10 bg-white/[0.035] text-zinc-100 placeholder:text-zinc-600 focus-visible:border-cyan-400/40";
const textareaClass =
  "min-h-28 border-white/10 bg-white/[0.035] text-zinc-100 placeholder:text-zinc-600 focus-visible:border-cyan-400/40";
const selectClass =
  "h-10 w-full rounded-lg border border-white/10 bg-[#111318] px-3 text-sm text-zinc-100 outline-none focus:border-cyan-400/40 focus:ring-3 focus:ring-cyan-400/10";

const fieldError = (message?: string) =>
  message ? (
    <p role="alert" className="mt-1.5 text-xs text-rose-400">
      {message}
    </p>
  ) : null;

function FormSection({
  number,
  title,
  description,
  children,
}: {
  number: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-[#0d0f13]/92">
      <div className="flex gap-4 border-b border-white/[0.06] px-5 py-4">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-cyan-400/10 font-mono text-xs text-cyan-300 ring-1 ring-inset ring-cyan-400/15">
          {number}
        </span>
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-500">{description}</p>
        </div>
      </div>
      <div className="space-y-5 p-5">{children}</div>
    </section>
  );
}

function fileIcon(kind?: PendingFile["kind"]) {
  if (kind === "replay") return FileArchive;
  if (kind === "video") return FileVideo;
  return ImageIcon;
}

async function uploadWithProgress(
  signedUrl: string,
  file: File,
  onProgress: (progress: number) => void,
) {
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", signedUrl);
    request.setRequestHeader("x-upsert", "false");
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(`Storage upload failed (${request.status}).`));
    });
    request.addEventListener("error", () => reject(new Error("Network error during upload.")));
    request.addEventListener("abort", () => reject(new Error("Upload cancelled.")));

    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    request.send(body);
  });
}

export function SubmissionForm() {
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [externalUrl, setExternalUrl] = useState("");
  const [externalUrls, setExternalUrls] = useState<string[]>([]);
  const [formError, setFormError] = useState<string>();
  const [successReference, setSuccessReference] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<SubmissionFormInput, unknown, SubmissionInput>({
    resolver: zodResolver(submissionSchema),
    defaultValues: {
      region: "NA",
      categories: [],
      externalUrls: [],
      attachments: [],
      privacyAcknowledged: false,
      unverifiedAcknowledged: false,
      website: "",
    },
  });

  const readyCount = files.filter((file) => file.status === "ready").length;
  const hasFileErrors = files.some((file) => file.status === "error");

  const validateAndAdd = useCallback(async (incoming: File[]) => {
    setFormError(undefined);
    setFiles((current) => {
      const remaining = Math.max(0, MAX_FILES_PER_SUBMISSION - current.length);
      const accepted = incoming.slice(0, remaining);
      const next = accepted.map<PendingFile>((file) => ({
        id: crypto.randomUUID(),
        file,
        status: "validating",
        progress: 0,
      }));

      if (incoming.length > remaining) {
        setFormError(`A maximum of ${MAX_FILES_PER_SUBMISSION} files is allowed.`);
      }

      void Promise.all(
        next.map(async (item) => {
          try {
            const validation = await validateEvidenceFile(item.file);
            if (!validation.valid) throw new Error(validation.error);
            const checksum = await sha256(item.file);
            setFiles((items) => {
              const duplicate = items.some(
                (candidate) => candidate.id !== item.id && candidate.checksum === checksum,
              );
              return items.map((candidate) =>
                candidate.id === item.id
                  ? duplicate
                    ? {
                        ...candidate,
                        status: "error",
                        error: "This exact file is already selected.",
                      }
                    : {
                        ...candidate,
                        status: "ready",
                        progress: 0,
                        kind: validation.kind,
                        detectedMime: validation.detectedMime,
                        checksum,
                      }
                  : candidate,
              );
            });
          } catch (error) {
            setFiles((items) =>
              items.map((candidate) =>
                candidate.id === item.id
                  ? {
                      ...candidate,
                      status: "error",
                      error: error instanceof Error ? error.message : "File validation failed.",
                    }
                  : candidate,
              ),
            );
          }
        }),
      );

      return [...current, ...next];
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: validateAndAdd,
    maxFiles: MAX_FILES_PER_SUBMISSION,
    multiple: true,
    noKeyboard: false,
  });

  const fileSummary = useMemo(
    () =>
      files.reduce(
        (summary, file) => {
          if (file.kind) summary[file.kind] += 1;
          return summary;
        },
        { replay: 0, screenshot: 0, video: 0 },
      ),
    [files],
  );

  const addExternalUrl = () => {
    try {
      const parsed = new URL(externalUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      if (externalUrls.length >= 8) {
        setFormError("A maximum of eight external links is allowed.");
        return;
      }
      setExternalUrls((items) => [...items, parsed.toString()]);
      setExternalUrl("");
      setFormError(undefined);
    } catch {
      setFormError("Enter a valid http or https evidence URL.");
    }
  };

  const updateFile = (id: string, patch: Partial<PendingFile>) => {
    setFiles((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const authorizeUpload = async (file: PendingFile): Promise<AuthorizedUpload> => {
    const headerBytes = new Uint8Array(await file.file.slice(0, 32).arrayBuffer());
    const response = await fetch("/api/uploads/authorize", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        filename: file.file.name,
        fileSize: file.file.size,
        browserMime: file.file.type,
        detectedMime: file.detectedMime,
        kind: file.kind,
        checksum: file.checksum,
        headerBase64: btoa(String.fromCharCode(...headerBytes)),
      }),
    });
    const payload = (await response.json()) as AuthorizedUpload & { error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Upload authorization failed.");
    return payload;
  };

  const submit = async (values: SubmissionInput) => {
    setFormError(undefined);
    setSuccessReference(undefined);

    if (files.some((file) => file.status === "validating")) {
      setFormError("Wait for file validation and checksums to finish.");
      return;
    }
    if (hasFileErrors) {
      setFormError("Remove invalid files before submitting.");
      return;
    }
    if (files.length === 0 && externalUrls.length === 0) {
      setFormError("Attach at least one evidence file or external evidence URL.");
      return;
    }

    setIsSubmitting(true);
    try {
      const demoMode =
        process.env.NEXT_PUBLIC_DEMO_MODE !== "false" ||
        !process.env.NEXT_PUBLIC_SUPABASE_URL;
      const attachments = [];

      for (const file of files) {
        if (!file.kind || !file.detectedMime || !file.checksum) continue;

        if (file.status === "uploaded" && file.storagePath) {
          attachments.push({
            storagePath: file.storagePath,
            originalFilename: file.file.name,
            detectedMime: file.detectedMime,
            fileSize: file.file.size,
            checksum: file.checksum,
            kind: file.kind,
          });
          continue;
        }

        if (demoMode) {
          updateFile(file.id, { status: "uploading", progress: 15 });
          await new Promise((resolve) => window.setTimeout(resolve, 180));
          updateFile(file.id, { progress: 64 });
          await new Promise((resolve) => window.setTimeout(resolve, 180));
          const path = `demo/${crypto.randomUUID()}/${file.file.name}`;
          updateFile(file.id, { status: "uploaded", progress: 100, storagePath: path });
          attachments.push({
            storagePath: path,
            originalFilename: file.file.name,
            detectedMime: file.detectedMime,
            fileSize: file.file.size,
            checksum: file.checksum,
            kind: file.kind,
          });
          continue;
        }

        updateFile(file.id, { status: "authorizing", progress: 0 });
        const authorization = await authorizeUpload(file);
        updateFile(file.id, {
          status: "uploading",
          storagePath: authorization.storagePath,
        });
        await uploadWithProgress(authorization.signedUrl, file.file, (progress) =>
          updateFile(file.id, { progress }),
        );
        updateFile(file.id, { status: "uploaded", progress: 100 });
        attachments.push({
          storagePath: authorization.storagePath,
          originalFilename: file.file.name,
          detectedMime: file.detectedMime,
          fileSize: file.file.size,
          checksum: file.checksum,
          kind: file.kind,
        });
      }

      const payload = submissionSchema.parse({
        ...values,
        externalUrls,
        attachments,
      });

      let reference: string;
      if (demoMode) {
        reference = `NX-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
        const existing = JSON.parse(
          window.localStorage.getItem("nexus-demo-submissions") ?? "[]",
        ) as unknown[];
        window.localStorage.setItem(
          "nexus-demo-submissions",
          JSON.stringify([...existing, { ...payload, reference, createdAt: new Date().toISOString() }]),
        );
      } else {
        const response = await fetch("/api/submissions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = (await response.json()) as { reference?: string; error?: string };
        if (!response.ok || !result.reference) {
          throw new Error(result.error ?? "The submission could not be saved.");
        }
        reference = result.reference;
      }

      setSuccessReference(reference);
      reset();
      setExternalUrls([]);
      setFiles([]);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successReference) {
    return (
      <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.045] p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-emerald-400/10 text-emerald-300">
          <CheckCircle2 className="size-6" />
        </span>
        <h2 className="mt-5 text-xl font-semibold text-zinc-100">Evidence record received</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-zinc-400">
          Your record is unverified and private by default. Reviewers can distinguish the
          observation from the interpretation you supplied.
        </p>
        <p className="mt-5 font-mono text-sm font-semibold text-cyan-300">{successReference}</p>
        <Button className="mt-6" variant="outline" onClick={() => setSuccessReference(undefined)}>
          Submit another record
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
      <FormSection
        number="01"
        title="Observed player"
        description="Record the displayed identifier exactly. Similar names are never merged automatically."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <Label htmlFor="playerIdentifier">Player name / BattleTag</Label>
            <Input
              id="playerIdentifier"
              placeholder="ExamplePlayer#1234"
              className={cn("mt-2", fieldClass)}
              {...register("playerIdentifier")}
            />
            {fieldError(errors.playerIdentifier?.message)}
          </div>
          <div>
            <Label htmlFor="region">Region</Label>
            <select id="region" className={cn("mt-2", selectClass)} {...register("region")}>
              {REGIONS.map((region) => (
                <option key={region}>{region}</option>
              ))}
            </select>
            {fieldError(errors.region?.message)}
          </div>
        </div>
        <div>
          <Label htmlFor="partyInformation">Team / party information (optional)</Label>
          <Textarea
            id="partyInformation"
            placeholder="Displayed party members, queue context, or relationship to the observed player."
            className={cn("mt-2 min-h-20", textareaClass)}
            {...register("partyInformation")}
          />
        </div>
      </FormSection>

      <FormSection
        number="02"
        title="Match context"
        description="A reliable match ID is the current match-deduplication key. Replay checksums prevent duplicate file storage."
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor="matchDate">Match date</Label>
            <Input
              id="matchDate"
              type="date"
              className={cn("mt-2", fieldClass)}
              {...register("matchDate")}
            />
            {fieldError(errors.matchDate?.message)}
          </div>
          <div>
            <Label htmlFor="approximateTime">Approximate time</Label>
            <Input
              id="approximateTime"
              type="time"
              className={cn("mt-2", fieldClass)}
              {...register("approximateTime")}
            />
          </div>
          <div>
            <Label htmlFor="externalMatchId">Match ID (optional)</Label>
            <Input
              id="externalMatchId"
              placeholder="If available"
              className={cn("mt-2", fieldClass)}
              {...register("externalMatchId")}
            />
          </div>
          <div>
            <Label htmlFor="gameMode">Game mode</Label>
            <Input
              id="gameMode"
              placeholder="Storm League"
              className={cn("mt-2", fieldClass)}
              {...register("gameMode")}
            />
            {fieldError(errors.gameMode?.message)}
          </div>
          <div>
            <Label htmlFor="map">Map</Label>
            <Input
              id="map"
              placeholder="Towers of Doom"
              className={cn("mt-2", fieldClass)}
              {...register("map")}
            />
            {fieldError(errors.map?.message)}
          </div>
          <div>
            <Label htmlFor="heroes">Relevant heroes</Label>
            <Input
              id="heroes"
              placeholder="Hero — displayed player"
              className={cn("mt-2", fieldClass)}
              {...register("heroes")}
            />
          </div>
        </div>
      </FormSection>

      <FormSection
        number="03"
        title="Submission topics"
        description="These labels describe what the contributor wants reviewed. They are not established findings."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {INCIDENT_CATEGORIES.map((category) => (
            <label
              key={category}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-sm text-zinc-300 transition-colors hover:border-cyan-400/20 hover:bg-cyan-400/[0.025]"
            >
              <input
                type="checkbox"
                value={category}
                className="mt-0.5 size-4 rounded border-white/20 accent-cyan-300"
                {...register("categories")}
              />
              <span>{INCIDENT_LABELS[category]}</span>
            </label>
          ))}
        </div>
        {fieldError(errors.categories?.message)}
      </FormSection>

      <FormSection
        number="04"
        title="Evidence files"
        description="Files are checksummed, signature-validated, and stored privately. Originals are never modified."
      >
        <div
          {...getRootProps()}
          className={cn(
            "flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors",
            isDragActive
              ? "border-cyan-300/60 bg-cyan-400/[0.06]"
              : "border-white/15 bg-white/[0.02] hover:border-cyan-400/30 hover:bg-cyan-400/[0.025]",
          )}
        >
          <input {...getInputProps()} aria-label="Choose evidence files" />
          <span className="grid size-11 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300">
            <UploadCloud className="size-5" />
          </span>
          <p className="mt-4 text-sm font-medium text-zinc-200">
            Drop evidence here or choose files
          </p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            StormReplay, PNG, JPEG, MP4, or WebM · 50 MB each · up to 8 files
          </p>
        </div>

        {files.length > 0 ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-3 pb-1 font-mono text-[0.65rem] uppercase tracking-wide text-zinc-600">
              <span>{readyCount} ready</span>
              <span>{fileSummary.replay} replays</span>
              <span>{fileSummary.screenshot} images</span>
              <span>{fileSummary.video} videos</span>
            </div>
            {files.map((item) => {
              const Icon = fileIcon(item.kind);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-zinc-400">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-zinc-200">{item.file.name}</p>
                      <p className="mt-0.5 text-xs text-zinc-600">
                        {formatBytes(item.file.size)}
                        {item.kind ? ` · ${item.kind}` : ""}
                      </p>
                    </div>
                    {item.status === "validating" || item.status === "authorizing" ? (
                      <LoaderCircle className="size-4 animate-spin text-cyan-300" />
                    ) : item.status === "uploaded" ? (
                      <Check className="size-4 text-emerald-300" />
                    ) : item.status === "error" ? (
                      <XCircle className="size-4 text-rose-400" />
                    ) : (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Remove ${item.file.name}`}
                        onClick={() =>
                          setFiles((items) => items.filter((file) => file.id !== item.id))
                        }
                      >
                        <Trash2 className="size-4 text-zinc-500" />
                      </Button>
                    )}
                  </div>
                  {item.status === "uploading" ? (
                    <div className="mt-3">
                      <Progress value={item.progress} />
                      <p className="mt-1 text-right font-mono text-[0.65rem] text-zinc-600">
                        {item.progress}%
                      </p>
                    </div>
                  ) : null}
                  {item.error ? <p className="mt-2 text-xs text-rose-400">{item.error}</p> : null}
                </div>
              );
            })}
          </div>
        ) : null}

        <div>
          <Label htmlFor="externalUrl">External evidence URL (optional)</Label>
          <div className="mt-2 flex gap-2">
            <Input
              id="externalUrl"
              type="url"
              value={externalUrl}
              onChange={(event) => setExternalUrl(event.target.value)}
              placeholder="https://..."
              className={fieldClass}
            />
            <Button type="button" variant="outline" onClick={addExternalUrl}>
              <Plus className="size-4" />
              Add
            </Button>
          </div>
          {externalUrls.length > 0 ? (
            <div className="mt-3 space-y-2">
              {externalUrls.map((url) => (
                <div
                  key={url}
                  className="flex items-center gap-2 rounded-lg border border-white/[0.07] px-3 py-2 text-xs text-zinc-400"
                >
                  <Link2 className="size-3.5 shrink-0 text-cyan-300" />
                  <span className="min-w-0 flex-1 truncate">{url}</span>
                  <button
                    type="button"
                    onClick={() => setExternalUrls((items) => items.filter((item) => item !== url))}
                    className="text-zinc-600 hover:text-zinc-300"
                    aria-label={`Remove ${url}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        number="05"
        title="Describe the record"
        description="Separate what happened from what you think it means. This distinction is central to Nexus."
      >
        <div>
          <Label htmlFor="description">Incident summary</Label>
          <Textarea
            id="description"
            placeholder="Provide enough context for an independent reviewer to understand the record."
            className={cn("mt-2", textareaClass)}
            {...register("description")}
          />
          {fieldError(errors.description?.message)}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div>
            <Label htmlFor="observedFacts" className="text-cyan-200">
              What did you directly observe?
            </Label>
            <Textarea
              id="observedFacts"
              placeholder="Visible actions, positions, timings, chat, or match events."
              className={cn("mt-2", textareaClass)}
              {...register("observedFacts")}
            />
            {fieldError(errors.observedFacts?.message)}
          </div>
          <div>
            <Label htmlFor="evidenceDemonstrates" className="text-violet-200">
              What does the evidence demonstrate?
            </Label>
            <Textarea
              id="evidenceDemonstrates"
              placeholder="State only what a reviewer can verify from the attached material."
              className={cn("mt-2", textareaClass)}
              {...register("evidenceDemonstrates")}
            />
            {fieldError(errors.evidenceDemonstrates?.message)}
          </div>
          <div>
            <Label htmlFor="hypothesis" className="text-amber-200">
              What do you suspect?
            </Label>
            <Textarea
              id="hypothesis"
              placeholder="Optional hypothesis and alternative explanations you considered."
              className={cn("mt-2", textareaClass)}
              {...register("hypothesis")}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="timestamps">Relevant timestamps (optional)</Label>
          <Textarea
            id="timestamps"
            placeholder="06:14 — pathing change; 12:03 — second event"
            className={cn("mt-2 min-h-20", textareaClass)}
            {...register("timestamps")}
          />
        </div>
      </FormSection>

      <FormSection
        number="06"
        title="Privacy and consent"
        description="Real-world identity is not required. Submitter information is never displayed publicly."
      >
        <div>
          <Label htmlFor="submitterAlias">Pseudonym (optional)</Label>
          <Input
            id="submitterAlias"
            placeholder="Private contributor alias"
            className={cn("mt-2", fieldClass)}
            {...register("submitterAlias")}
          />
        </div>
        <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.035] p-4">
          <div className="flex gap-3">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-emerald-300" />
            <div className="text-xs leading-5 text-zinc-400">
              <p className="font-medium text-zinc-200">Private evidence storage</p>
              <p className="mt-1">
                Attachments are stored in a private bucket and are not published automatically.
                Authorized reviewers access originals through short-lived signed URLs.
              </p>
            </div>
          </div>
        </div>
        <label className="flex items-start gap-3 text-sm leading-5 text-zinc-400">
          <input
            type="checkbox"
            className="mt-0.5 size-4 rounded accent-cyan-300"
            {...register("privacyAcknowledged")}
          />
          I understand that evidence is preserved for integrity research and reviewed under the
          evidence guidelines.
        </label>
        {fieldError(errors.privacyAcknowledged?.message)}
        <label className="flex items-start gap-3 text-sm leading-5 text-zinc-400">
          <input
            type="checkbox"
            className="mt-0.5 size-4 rounded accent-cyan-300"
            {...register("unverifiedAcknowledged")}
          />
          I understand that this submission remains unverified and must not be treated as proof of
          wrongdoing.
        </label>
        {fieldError(errors.unverifiedAcknowledged?.message)}
        <div className="hidden" aria-hidden="true">
          <Label htmlFor="website">Website</Label>
          <Input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
        </div>
      </FormSection>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-4 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {formError}
        </div>
      ) : null}

      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.035] p-5 sm:flex-row sm:items-center">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-cyan-300" />
          <div>
            <p className="text-sm font-medium text-zinc-200">Submit as an unverified record</p>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              Checksums and immutable timestamps are recorded before review.
            </p>
          </div>
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || hasFileErrors}
          className="min-w-40 bg-cyan-300 text-[#061014] hover:bg-cyan-200"
        >
          {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : <UploadCloud />}
          {isSubmitting ? "Submitting…" : "Submit evidence"}
        </Button>
      </div>
    </form>
  );
}

