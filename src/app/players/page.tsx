import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileStack, Search, Swords, Users } from "lucide-react";

import { CategoryTags, PageHeader } from "@/components/nexus-ui";
import { Card, CardContent } from "@/components/ui/card";
import { getRepositorySnapshot } from "@/lib/repository";

export const metadata: Metadata = {
  title: "Observed Players",
  description:
    "Internal timelines for observed player identifiers, deduplicated by match.",
};

export default async function PlayersPage() {
  const snapshot = await getRepositorySnapshot();
  const isDemo = snapshot.source === "demo";
  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Identifier index"
          title="Observed players"
          description="Identifiers are stored exactly as observed and normalized only for search. Similar names are not assumed to represent the same person or account."
        />

        <div className="rounded-xl border border-violet-400/15 bg-violet-400/[0.035] p-4 text-sm leading-6 text-zinc-400">
          <strong className="font-medium text-violet-200">Not a leaderboard.</strong> This view
          organizes evidence for research. More records do not imply greater culpability.
          {isDemo ? " All displayed identifiers are synthetic demo data." : null}
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {snapshot.players.map((player) => {
            const totalFiles = Object.values(player.evidenceCounts).reduce(
              (sum, value) => sum + (value ?? 0),
              0,
            );
            return (
              <Card
                key={player.id}
                className="group border-white/[0.07] bg-[#0d0f13]/95 shadow-none transition-colors hover:border-cyan-400/20"
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-semibold text-zinc-100">
                        {player.displayIdentifier}
                      </p>
                      <p className="mt-1 text-xs text-zinc-600">
                        Region {player.region} · {isDemo ? "synthetic demo" : "private record"}
                      </p>
                    </div>
                    <span className="grid size-9 place-items-center rounded-lg bg-cyan-400/10 text-cyan-300">
                      <Users className="size-4" />
                    </span>
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-white/[0.025] p-3">
                      <Swords className="size-3.5 text-violet-300" />
                      <p className="mt-2 text-lg font-semibold text-zinc-200">{player.matchCount}</p>
                      <p className="text-[0.68rem] text-zinc-600">Matches</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.025] p-3">
                      <Users className="size-3.5 text-emerald-300" />
                      <p className="mt-2 text-lg font-semibold text-zinc-200">
                        {player.contributorCount}
                      </p>
                      <p className="text-[0.68rem] text-zinc-600">Contributors</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.025] p-3">
                      <FileStack className="size-3.5 text-cyan-300" />
                      <p className="mt-2 text-lg font-semibold text-zinc-200">{totalFiles}</p>
                      <p className="text-[0.68rem] text-zinc-600">Evidence</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <CategoryTags categories={player.categories} limit={2} />
                  </div>
                  <Link
                    href={`/players/${player.id}`}
                    className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4 text-sm font-medium text-zinc-400 transition-colors group-hover:text-cyan-300"
                  >
                    View evidence timeline
                    <ArrowRight className="size-4" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-zinc-600">
          <Search className="size-3.5" />
          Use Evidence Explorer for cross-identifier and match-level filtering.
        </div>
      </div>
    </div>
  );
}

