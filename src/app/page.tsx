import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  FileImage,
  Film,
  LogIn,
  ScanSearch,
  ScrollText,
  ShieldAlert,
  Swords,
  Users,
} from "lucide-react";

import {
  CategoryChart,
  RegionChart,
  SubmissionTrendChart,
} from "@/components/dashboard-charts";
import {
  CategoryTags,
  EvidenceKindList,
  MetricCard,
  PageHeader,
  StatusBadge,
} from "@/components/nexus-ui";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildDashboardData } from "@/lib/dashboard";
import { getRepositorySnapshot } from "@/lib/repository";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function Home() {
  const snapshot = await getRepositorySnapshot();
  const dashboard = buildDashboardData(snapshot);
  const isDemo = snapshot.source === "demo";
  let hasReviewerAccess = true;
  if (!isDemo) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      hasReviewerAccess = false;
    } else {
      const { data: reviewer } = await supabase
        .from("reviewer_profiles")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      hasReviewerAccess = Boolean(reviewer);
    }
  }

  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1500px] space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Repository overview"
          title="Evidence before judgment."
          description="Nexus preserves and organizes gameplay-integrity evidence so recurring patterns can be researched without turning allegations into verdicts."
          actions={
            <Link
              href="/inspect"
              className={buttonVariants({
                size: "lg",
                className:
                  "bg-cyan-300 text-[#061014] shadow-[0_0_32px_-14px_rgba(34,211,238,.9)] hover:bg-cyan-200",
              })}
            >
              <ScanSearch className="size-4" />
              Inspect a replay
            </Link>
          }
        />

        {!hasReviewerAccess ? (
          <div className="flex flex-col gap-4 rounded-xl border border-amber-400/15 bg-amber-400/[0.035] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-amber-200">Private repository access required</p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
                The zero-value cards below do not represent repository totals. Sign in with an
                approved reviewer profile to query private records.
              </p>
            </div>
            <Link href="/login?next=/" className={buttonVariants({ variant: "outline" })}>
              <LogIn className="size-4" />
              Reviewer sign in
            </Link>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <MetricCard
            label="Total submissions"
            value={dashboard.metrics.submissions}
            detail="Contributor records received"
            icon={ScanSearch}
          />
          <MetricCard
            label="Unique matches"
            value={dashboard.metrics.uniqueMatches}
            detail="Deduplicated match records"
            icon={Swords}
            accent="violet"
          />
          <MetricCard
            label="Observed identifiers"
            value={dashboard.metrics.observedPlayers}
            detail="Not identity-merged"
            icon={Users}
            accent="emerald"
          />
          <MetricCard
            label="Replay files"
            value={dashboard.metrics.replays}
            detail="Originals preserved"
            icon={ScrollText}
          />
          <MetricCard
            label="Screenshots"
            value={dashboard.metrics.screenshots}
            detail="Private by default"
            icon={FileImage}
            accent="violet"
          />
          <MetricCard
            label="Video files"
            value={dashboard.metrics.videos}
            detail="Checksummed at upload"
            icon={Film}
            accent="amber"
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.45fr_.8fr]">
          <Card className="border-white/[0.07] bg-[#0d0f13]/90 shadow-none">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle className="text-sm font-medium text-zinc-200">
                  Collection activity
                </CardTitle>
                <p className="mt-1 text-xs text-zinc-500">
                  Submissions are shown separately from deduplicated matches.
                </p>
              </div>
              <span className="rounded-full bg-cyan-400/10 px-2.5 py-1 font-mono text-[0.65rem] uppercase tracking-wide text-cyan-300">
                {isDemo ? "Synthetic demo" : "Repository data"}
              </span>
            </CardHeader>
            <CardContent>
              <SubmissionTrendChart data={dashboard.submissionsOverTime} />
            </CardContent>
          </Card>

          <Card className="border-amber-400/15 bg-amber-400/[0.035] shadow-none">
            <CardContent className="flex h-full flex-col justify-between p-5">
              <div>
                <span className="mb-5 grid size-10 place-items-center rounded-xl bg-amber-400/10 text-amber-300 ring-1 ring-inset ring-amber-400/15">
                  <ShieldAlert className="size-5" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-semibold text-zinc-100">Read the evidence carefully</h2>
                <p className="mt-3 text-sm leading-6 text-zinc-400">
                  Evidence volume is not a guilt score. Duplicate reports can describe one match,
                  contributor interpretations can be wrong, and unusual play can have benign
                  explanations.
                </p>
              </div>
              <Link
                href="/methodology"
                className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-amber-300 hover:text-amber-200"
              >
                Review the methodology
                <ArrowRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="border-white/[0.07] bg-[#0d0f13]/90 shadow-none">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-zinc-200">
                Evidence by submission topic
              </CardTitle>
              <p className="text-xs text-zinc-500">Categories are allegations, not findings.</p>
            </CardHeader>
            <CardContent>
              <CategoryChart data={dashboard.categoryDistribution} />
            </CardContent>
          </Card>
          <Card className="border-white/[0.07] bg-[#0d0f13]/90 shadow-none">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-zinc-200">
                Regional distribution
              </CardTitle>
              <p className="text-xs text-zinc-500">
                Distribution of {isDemo ? "synthetic" : "reviewable"} submission records.
              </p>
            </CardHeader>
            <CardContent>
              <RegionChart data={dashboard.regionDistribution} />
            </CardContent>
          </Card>
        </div>

        <Card className="border-white/[0.07] bg-[#0d0f13]/90 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-medium text-zinc-200">
                Recent evidence records
              </CardTitle>
              <p className="mt-1 text-xs text-zinc-500">
                {isDemo
                  ? "Every identifier and record below is synthetic demo data."
                  : "Private repository records visible to the signed-in reviewer."}
              </p>
            </div>
            <Link href="/evidence" className={buttonVariants({ variant: "ghost" })}>
              Explore all
              <ArrowRight className="size-4" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-white/[0.06] p-0">
            {snapshot.submissions.slice(0, 4).map((submission) => (
              <Link
                key={submission.id}
                href={`/evidence?record=${submission.reference}`}
                className="grid gap-4 px-5 py-4 transition-colors hover:bg-white/[0.025] md:grid-cols-[9rem_1fr_auto] md:items-center"
              >
                <div>
                  <p className="font-mono text-xs font-medium text-cyan-300">
                    {submission.reference}
                  </p>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600">
                    <CalendarDays className="size-3" />
                    {new Intl.DateTimeFormat("en", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      timeZone: "UTC",
                    }).format(new Date(submission.createdAt))}
                  </span>
                </div>
                <div className="min-w-0 space-y-2">
                  <CategoryTags categories={submission.categories} limit={2} />
                  <EvidenceKindList kinds={submission.evidence.map((item) => item.kind)} />
                </div>
                <StatusBadge status={submission.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
