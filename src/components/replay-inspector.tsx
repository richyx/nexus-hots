"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileSearch,
  LoaderCircle,
  MessageSquareWarning,
  PlugZap,
  RotateCcw,
  ShieldCheck,
  Skull,
  UploadCloud,
  Users,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { demoInspectionReport } from "@/lib/demo-inspection";
import { formatBytes } from "@/lib/domain";
import { validateEvidenceFile } from "@/lib/file-validation";
import {
  REVIEW_OUTCOMES,
  type InspectionPlayer,
  type InspectionReport,
  type InspectionSignal,
  type ReviewOutcome,
} from "@/lib/inspection";
import { cn } from "@/lib/utils";

const outcomeLabels: Record<ReviewOutcome, string> = {
  benign: "Benign explanation",
  concerning: "Concerning evidence",
  inconclusive: "Inconclusive",
  needs_more_evidence: "Needs more evidence",
};

const signalMeta = {
  disconnect: {
    label: "Disconnect",
    icon: PlugZap,
    className: "border-amber-400/20 bg-amber-400/[0.045] text-amber-200",
  },
  typed_toxicity: {
    label: "Typed chat",
    icon: MessageSquareWarning,
    className: "border-rose-400/20 bg-rose-400/[0.045] text-rose-200",
  },
  high_death_count: {
    label: "Death count",
    icon: Skull,
    className: "border-violet-400/20 bg-violet-400/[0.045] text-violet-200",
  },
} satisfies Record<
  InspectionSignal["kind"],
  { label: string; icon: typeof PlugZap; className: string }
>;

function highestPriorityPlayer(report: InspectionReport) {
  return [...report.players].sort((a, b) => b.reviewPriority - a.reviewPriority)[0]?.id;
}

function ReplayDropzone({
  busy,
  progress,
  onFile,
}: {
  busy: boolean;
  progress: number;
  onFile: (file: File) => void;
}) {
  const onDrop = useCallback(
    (files: File[]) => {
      const file = files[0];
      if (file && !busy) onFile(file);
    },
    [busy, onFile],
  );
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    maxFiles: 1,
    disabled: busy,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center transition-colors",
        isDragActive
          ? "border-cyan-300/60 bg-cyan-400/[0.07]"
          : "border-white/15 bg-white/[0.02] hover:border-cyan-400/30 hover:bg-cyan-400/[0.03]",
        busy && "cursor-wait opacity-75",
      )}
    >
      <input {...getInputProps()} aria-label="Choose a StormReplay file" />
      <span className="grid size-14 place-items-center rounded-2xl bg-cyan-400/10 text-cyan-300 ring-1 ring-inset ring-cyan-400/15">
        {busy ? <LoaderCircle className="size-6 animate-spin" /> : <UploadCloud className="size-6" />}
      </span>
      <h2 className="mt-5 text-lg font-semibold text-zinc-100">
        {busy ? "Building inspection report…" : "Drop a StormReplay to inspect"}
      </h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">
        The replay is parsed into objective match facts, typed chat, disconnects, and bounded
        review-priority signals. It does not produce a guilt verdict.
      </p>
      <p className="mt-4 font-mono text-[0.68rem] uppercase tracking-wider text-zinc-600">
        One .StormReplay · up to 50 MB
      </p>
      {busy ? (
        <div className="mt-6 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-cyan-300 transition-[width] duration-300"
            style={{ width: `${Math.max(8, progress)}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function SignalCard({ signal }: { signal: InspectionSignal }) {
  const meta = signalMeta[signal.kind];
  const Icon = meta.icon;
  return (
    <article className={cn("rounded-xl border p-4", meta.className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="size-4" />
          <h4 className="text-sm font-semibold">{signal.title}</h4>
        </div>
        <div className="flex gap-2">
          <Badge variant="outline" className="border-current/20 bg-black/10 text-[0.65rem] uppercase">
            {meta.label}
          </Badge>
          <Badge variant="outline" className="border-current/20 bg-black/10 text-[0.65rem] uppercase">
            {signal.confidence}
          </Badge>
        </div>
      </div>
      {signal.timestamp ? (
        <p className="mt-3 flex items-center gap-1.5 font-mono text-xs opacity-70">
          <Clock3 className="size-3" />
          {signal.timestamp}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-6 text-zinc-200">{signal.observedFact}</p>
      <div className="mt-3 grid gap-3 text-xs leading-5 text-zinc-400 md:grid-cols-2">
        <p>
          <strong className="text-zinc-300">Interpretation:</strong> {signal.interpretation}
        </p>
        <p>
          <strong className="text-zinc-300">Caveat:</strong> {signal.caveat}
        </p>
      </div>
      <p className="mt-3 font-mono text-[0.62rem] uppercase tracking-wide text-zinc-600">
        Source: {signal.source}
      </p>
    </article>
  );
}

function PlayerPicker({
  players,
  selectedId,
  onSelect,
}: {
  players: InspectionPlayer[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
      {players.map((player) => (
        <button
          key={player.id}
          type="button"
          onClick={() => onSelect(player.id)}
          className={cn(
            "rounded-xl border p-3 text-left transition-colors",
            selectedId === player.id
              ? "border-cyan-400/30 bg-cyan-400/[0.07]"
              : "border-white/[0.07] bg-white/[0.02] hover:border-white/15",
          )}
        >
          <p className="truncate font-mono text-xs font-semibold text-zinc-100">
            {player.displayIdentifier}
          </p>
          <p className="mt-1 truncate text-xs text-zinc-500">{player.hero}</p>
          <div className="mt-3 flex items-center justify-between text-[0.68rem]">
            <span className="uppercase text-zinc-600">{player.team}</span>
            <span className={player.reviewPriority > 0 ? "text-amber-300" : "text-zinc-600"}>
              Priority {player.reviewPriority}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

function ReviewPanel({ report, player }: { report: InspectionReport; player: InspectionPlayer }) {
  const [outcome, setOutcome] = useState<ReviewOutcome>();
  const [rationale, setRationale] = useState("");
  const [saved, setSaved] = useState(false);

  const save = () => {
    if (!outcome || rationale.trim().length < 20) return;
    const key = "nexus-demo-review-decisions";
    const existing = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown[];
    window.localStorage.setItem(
      key,
      JSON.stringify([
        ...existing,
        {
          reportId: report.id,
          playerId: player.id,
          outcome,
          rationale,
          createdAt: new Date().toISOString(),
          visibility: "blind-private-demo",
        },
      ]),
    );
    setSaved(true);
  };

  return (
    <Card className="border-emerald-400/15 bg-emerald-400/[0.035] shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm text-zinc-100">
          <ShieldCheck className="size-4 text-emerald-300" />
          Independent reviewer assessment
        </CardTitle>
        <p className="text-xs leading-5 text-zinc-500">
          This prototype saves one private local decision. It does not publish a vote, reputation
          score, or player list.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          {REVIEW_OUTCOMES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setOutcome(value);
                setSaved(false);
              }}
              className={cn(
                "rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                outcome === value
                  ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
                  : "border-white/[0.08] bg-black/10 text-zinc-400 hover:border-white/15",
              )}
            >
              {outcomeLabels[value]}
            </button>
          ))}
        </div>
        <Textarea
          value={rationale}
          onChange={(event) => {
            setRationale(event.target.value);
            setSaved(false);
          }}
          placeholder="Cite the replay fact, timestamp, benign alternatives, and remaining uncertainty."
          className="min-h-28 border-white/10 bg-black/10 text-zinc-100 placeholder:text-zinc-600"
          maxLength={2000}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-600">
            Other reviewers’ decisions remain hidden · rationale minimum 20 characters.
          </p>
          <Button
            type="button"
            onClick={save}
            disabled={!outcome || rationale.trim().length < 20 || saved}
          >
            {saved ? <CheckCircle2 className="size-4" /> : <ShieldCheck className="size-4" />}
            {saved ? "Decision saved locally" : "Save blind decision"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function InspectionResult({
  report,
  onReset,
}: {
  report: InspectionReport;
  onReset: () => void;
}) {
  const [selectedId, setSelectedId] = useState(() => highestPriorityPlayer(report) ?? "");
  const player = report.players.find((candidate) => candidate.id === selectedId) ?? report.players[0];

  if (!player) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.035] p-5 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-cyan-400/20 text-cyan-300">
              {report.source === "synthetic_demo" ? "Synthetic demo" : "Private inspection"}
            </Badge>
            <Badge variant="outline" className="border-white/10 text-zinc-400">
              Build {report.parser.replayBuild}
            </Badge>
          </div>
          <h2 className="mt-3 text-xl font-semibold text-zinc-100">
            {report.match.map} · {report.match.gameMode}
          </h2>
          <p className="mt-2 text-sm text-zinc-500">
            {report.match.region} · {report.match.duration} · {report.players.length} players
          </p>
          <p className="mt-2 font-mono text-[0.65rem] text-zinc-600">
            {report.filename} · {report.parser.name} {report.parser.version}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onReset}>
          <RotateCcw className="size-4" />
          Inspect another
        </Button>
      </div>

      <PlayerPicker players={report.players} selectedId={player.id} onSelect={setSelectedId} />

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card className="border-white/[0.07] bg-[#0d0f13]/95 shadow-none">
            <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                ["Review priority", player.reviewPriority],
                ["Deaths", player.deaths],
                ["Takedowns", player.takedowns],
                ["Disconnects", player.disconnectCount],
                ["Recorded chat", player.chatMessages.length],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-white/[0.025] p-3">
                  <p className="text-[0.68rem] text-zinc-600">{label}</p>
                  <p className="mt-1 text-xl font-semibold text-zinc-200">{value}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Review-priority signals</h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Facts and interpretations are shown separately.
                </p>
              </div>
              <span className="font-mono text-xs text-zinc-600">
                {player.signals.length} signals
              </span>
            </div>
            {player.signals.length ? (
              <div className="space-y-3">
                {player.signals.map((signal) => (
                  <SignalCard key={signal.id} signal={signal} />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-6 text-center">
                <CheckCircle2 className="mx-auto size-5 text-emerald-300" />
                <p className="mt-3 text-sm text-zinc-300">No supported signals were detected.</p>
                <p className="mt-1 text-xs text-zinc-600">
                  This is not proof that no disruptive behavior occurred.
                </p>
              </div>
            )}
          </section>

          <ReviewPanel key={player.id} report={report} player={player} />
        </div>

        <aside className="space-y-4">
          <Card className="border-white/[0.07] bg-[#0d0f13]/95 shadow-none">
            <CardHeader>
              <CardTitle className="text-sm">Analysis coverage</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {[
                ["Roster", report.coverage.roster],
                ["Score screen", report.coverage.scoreScreen],
                ["Disconnects", report.coverage.disconnects],
                ["Typed chat", report.coverage.typedChat],
                ["Voice chat", report.coverage.voiceChat],
                ["Vision reconstruction", report.coverage.visionReconstruction],
              ].map(([label, available]) => (
                <div key={String(label)} className="flex items-center justify-between">
                  <span className="text-zinc-500">{label}</span>
                  <span className={available ? "text-emerald-300" : "text-zinc-700"}>
                    {available ? "Available" : "Not analyzed"}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="border-amber-400/15 bg-amber-400/[0.035] shadow-none">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm text-amber-200">
                <AlertCircle className="size-4" />
                Limits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs leading-5 text-zinc-500">
                {report.limitations.map((limitation) => (
                  <li key={limitation} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-amber-300/60" />
                    {limitation}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export function ReplayInspector({ initialDemo = false }: { initialDemo?: boolean }) {
  const [report, setReport] = useState<InspectionReport | undefined>(
    initialDemo ? demoInspectionReport : undefined,
  );
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>();
  const [selectedFile, setSelectedFile] = useState<File>();

  const inspect = useCallback(async (file: File) => {
    setError(undefined);
    setSelectedFile(file);
    const validation = await validateEvidenceFile(file);
    if (!validation.valid || validation.kind !== "replay") {
      setError(validation.error ?? "Choose a valid StormReplay file.");
      return;
    }

    setBusy(true);
    setProgress(5);
    const body = new FormData();
    body.append("replay", file);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/inspect");
    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        setProgress(Math.min(65, Math.round((event.loaded / event.total) * 65)));
      }
    });
    request.upload.addEventListener("load", () => setProgress(72));

    await new Promise<void>((resolve) => {
      request.addEventListener("load", () => {
        try {
          const payload = JSON.parse(request.responseText) as InspectionReport & {
            error?: string;
          };
          if (request.status < 200 || request.status >= 300) {
            throw new Error(payload.error ?? "Replay inspection failed.");
          }
          setProgress(100);
          setReport(payload);
        } catch (requestError) {
          setError(
            requestError instanceof Error ? requestError.message : "Replay inspection failed.",
          );
        } finally {
          setBusy(false);
          resolve();
        }
      });
      request.addEventListener("error", () => {
        setError("Network error while uploading the replay.");
        setBusy(false);
        resolve();
      });
      request.send(body);
    });
  }, []);

  const fileDetail = useMemo(
    () => (selectedFile ? `${selectedFile.name} · ${formatBytes(selectedFile.size)}` : undefined),
    [selectedFile],
  );

  if (report) {
    return (
      <InspectionResult
        report={report}
        onReset={() => {
          setReport(undefined);
          setSelectedFile(undefined);
          setError(undefined);
          setProgress(0);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <ReplayDropzone busy={busy} progress={progress} onFile={inspect} />
      <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 sm:flex-row">
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <Users className="size-4 text-violet-300" />
          No replay available? Load a clearly labeled synthetic report to review the workflow.
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setReport(demoInspectionReport);
            setError(undefined);
          }}
        >
          <FileSearch className="size-4" />
          Load synthetic inspection
        </Button>
      </div>
      {fileDetail && !error ? (
        <p className="text-center font-mono text-xs text-zinc-600">{fileDetail}</p>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-4 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p>{error}</p>
            <button
              type="button"
              className="mt-2 text-xs text-cyan-300 hover:text-cyan-200"
              onClick={() => setReport(demoInspectionReport)}
            >
              Open the synthetic report instead
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

