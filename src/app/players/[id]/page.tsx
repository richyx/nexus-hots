import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  FileImage,
  Film,
  ScrollText,
  ShieldAlert,
  Swords,
  Users,
} from "lucide-react";

import {
  CategoryTags,
  EvidenceKindList,
  MetricCard,
  StatusBadge,
} from "@/components/nexus-ui";
import { buttonVariants } from "@/components/ui/button";
import { demoPlayers } from "@/lib/demo-data";
import { getRepositorySnapshot } from "@/lib/repository";

export function generateStaticParams() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") return [];
  return demoPlayers.map((player) => ({ id: player.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const snapshot = await getRepositorySnapshot();
  const player = snapshot.players.find((item) => item.id === id);
  return { title: player ? `${player.displayIdentifier} — Evidence Timeline` : "Player not found" };
}

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const snapshot = await getRepositorySnapshot();
  const player = snapshot.players.find((item) => item.id === id);
  if (!player) notFound();
  const isDemo = snapshot.source === "demo";

  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1300px] space-y-7 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          href="/players"
          className={buttonVariants({
            variant: "ghost",
            className: "-ml-2 text-zinc-500",
          })}
        >
          <ArrowLeft className="size-4" />
          Observed players
        </Link>

        <div className="flex flex-col gap-5 border-b border-white/[0.06] pb-7 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-cyan-300">
              {isDemo ? "Synthetic identifier timeline" : "Private evidence timeline"}
            </p>
            <h1 className="mt-3 font-mono text-2xl font-semibold text-zinc-50 md:text-3xl">
              {player.displayIdentifier}
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
              Region {player.region} · first documented{" "}
              {new Intl.DateTimeFormat("en", {
                month: "short",
                day: "numeric",
                year: "numeric",
                timeZone: "UTC",
              }).format(new Date(player.createdAt))}
            </p>
          </div>
          <CategoryTags categories={player.categories} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard
            label="Unique matches"
            value={player.matchCount}
            detail="Deduplicated incidents"
            icon={Swords}
          />
          <MetricCard
            label="Contributors"
            value={player.contributorCount}
            detail="Independent aliases"
            icon={Users}
            accent="emerald"
          />
          <MetricCard
            label="Replay files"
            value={player.evidenceCounts.replay ?? 0}
            detail="Private originals"
            icon={ScrollText}
            accent="violet"
          />
          <MetricCard
            label="Screenshots"
            value={player.evidenceCounts.screenshot ?? 0}
            detail="Checksummed files"
            icon={FileImage}
          />
          <MetricCard
            label="Videos"
            value={player.evidenceCounts.video ?? 0}
            detail="Private originals"
            icon={Film}
            accent="amber"
          />
        </div>

        <div className="flex gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.035] p-4 text-sm leading-6 text-zinc-400">
          <ShieldAlert className="mt-1 size-4 shrink-0 text-amber-300" />
          <p>
            This timeline describes records associated with one displayed identifier. It does not
            establish who controlled an account, why an event occurred, or whether any rule was
            violated.
          </p>
        </div>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Evidence timeline</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Ordered by match date, not submission volume.
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-600">
              {player.timeline.length} submission links
            </span>
          </div>

          <div className="relative space-y-4 before:absolute before:top-5 before:bottom-5 before:left-[1.18rem] before:w-px before:bg-white/[0.08]">
            {player.timeline.map((item) => {
              const match = snapshot.matches.find((candidate) => candidate.id === item.matchId);
              return (
                <article
                  key={`${item.submissionId}-${item.matchId}`}
                  className="relative pl-12"
                >
                  <span className="absolute top-5 left-3 grid size-4 place-items-center rounded-full border border-cyan-400/30 bg-[#0d0f13]">
                    <span className="size-1.5 rounded-full bg-cyan-300" />
                  </span>
                  <div className="rounded-2xl border border-white/[0.07] bg-[#0d0f13]/95 p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <Link
                            href={`/evidence?record=${item.reference}`}
                            className="font-mono text-sm font-semibold text-cyan-300 hover:text-cyan-200"
                          >
                            {item.reference}
                          </Link>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
                          <CalendarDays className="size-3.5" />
                          {new Intl.DateTimeFormat("en", {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                            timeZone: "UTC",
                          }).format(new Date(item.matchDate))}
                          {match ? ` · ${match.map} · ${match.gameMode}` : ""}
                        </p>
                      </div>
                      <CategoryTags categories={item.categories} />
                    </div>
                    <p className="mt-4 border-l border-cyan-400/20 pl-4 text-sm leading-6 text-zinc-400">
                      {item.observedFacts}
                    </p>
                    <div className="mt-4 border-t border-white/[0.06] pt-4">
                      <EvidenceKindList kinds={item.evidenceKinds} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

