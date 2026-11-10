import type { LucideIcon } from "lucide-react";
import { Circle, Film, ImageIcon, Link2, Radio, ScrollText } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  INCIDENT_LABELS,
  STATUS_LABELS,
  type EvidenceKind,
  type IncidentCategory,
  type SubmissionStatus,
} from "@/lib/domain";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 border-b border-white/[0.06] pb-7 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        <div className="mb-3 flex items-center gap-2 font-mono text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-cyan-300">
          <Radio className="size-3.5" aria-hidden="true" />
          {eyebrow}
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-50 md:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400 md:text-base">
          {description}
        </p>
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = "cyan",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  accent?: "cyan" | "violet" | "emerald" | "amber";
}) {
  const accents = {
    cyan: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/15",
    violet: "bg-violet-400/10 text-violet-300 ring-violet-400/15",
    emerald: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/15",
    amber: "bg-amber-400/10 text-amber-300 ring-amber-400/15",
  };

  return (
    <Card className="border-white/[0.07] bg-white/[0.025] shadow-none">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-zinc-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">{value}</p>
          </div>
          <span className={cn("rounded-lg p-2 ring-1 ring-inset", accents[accent])}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-xs leading-5 text-zinc-500">{detail}</p>
      </CardContent>
    </Card>
  );
}

export function CategoryTags({
  categories,
  limit,
}: {
  categories: IncidentCategory[];
  limit?: number;
}) {
  const visible = limit ? categories.slice(0, limit) : categories;
  const remaining = categories.length - visible.length;

  return (
    <div className="flex flex-wrap gap-1.5">
      {visible.map((category) => (
        <Badge
          key={category}
          variant="outline"
          className="border-white/10 bg-white/[0.035] font-normal text-zinc-300"
        >
          {INCIDENT_LABELS[category]}
        </Badge>
      ))}
      {remaining > 0 ? (
        <Badge variant="outline" className="border-white/10 text-zinc-500">
          +{remaining}
        </Badge>
      ) : null}
    </div>
  );
}

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  const styles: Record<SubmissionStatus, string> = {
    unverified: "border-amber-400/20 bg-amber-400/10 text-amber-300",
    in_review: "border-cyan-400/20 bg-cyan-400/10 text-cyan-300",
    corroborated: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
    closed: "border-zinc-400/20 bg-zinc-400/10 text-zinc-400",
  };

  return (
    <Badge variant="outline" className={cn("font-mono text-[0.65rem] uppercase", styles[status])}>
      <Circle className="size-1.5 fill-current" />
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export const evidenceKindMeta: Record<
  EvidenceKind,
  { label: string; icon: LucideIcon; color: string }
> = {
  replay: { label: "Replay", icon: ScrollText, color: "text-cyan-300" },
  screenshot: { label: "Screenshot", icon: ImageIcon, color: "text-violet-300" },
  video: { label: "Video", icon: Film, color: "text-amber-300" },
  external_url: { label: "External link", icon: Link2, color: "text-zinc-400" },
};

export function EvidenceKindList({ kinds }: { kinds: EvidenceKind[] }) {
  const counts = kinds.reduce<Partial<Record<EvidenceKind, number>>>((acc, kind) => {
    acc[kind] = (acc[kind] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="flex flex-wrap items-center gap-3">
      {Object.entries(counts).map(([kind, count]) => {
        const meta = evidenceKindMeta[kind as EvidenceKind];
        const Icon = meta.icon;
        return (
          <span key={kind} className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
            <Icon className={cn("size-3.5", meta.color)} aria-hidden="true" />
            {count} {meta.label.toLowerCase()}
          </span>
        );
      })}
    </div>
  );
}

export function EvidencePrinciple({
  title,
  children,
  tone = "default",
}: {
  title: string;
  children: ReactNode;
  tone?: "default" | "observed" | "interpretation" | "conclusion";
}) {
  const tones = {
    default: "border-white/[0.07] bg-white/[0.025]",
    observed: "border-cyan-400/15 bg-cyan-400/[0.045]",
    interpretation: "border-violet-400/15 bg-violet-400/[0.045]",
    conclusion: "border-emerald-400/15 bg-emerald-400/[0.045]",
  };

  return (
    <div className={cn("rounded-xl border p-4", tones[tone])}>
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-200">
        <ScrollText className="size-4 text-zinc-500" aria-hidden="true" />
        {title}
      </div>
      <div className="text-sm leading-6 text-zinc-400">{children}</div>
    </div>
  );
}

