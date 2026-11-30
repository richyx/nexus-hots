import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  FileStack,
  Fingerprint,
  MapPinned,
  Swords,
} from "lucide-react";

import { CategoryTags, PageHeader } from "@/components/nexus-ui";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getRepositorySnapshot } from "@/lib/repository";

export const metadata: Metadata = {
  title: "Matches",
  description:
    "Deduplicated match records linked to one or more evidence submissions.",
};

export default async function MatchesPage() {
  const snapshot = await getRepositorySnapshot();
  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1400px] space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Deduplicated match index"
          title="Matches"
          description="One match can have multiple submissions and contributors. Nexus counts the match once while preserving each independent evidence record."
        />

        <div className="grid gap-4">
          {snapshot.matches.map((match) => {
            const submissions = snapshot.submissions.filter((submission) =>
              submission.matchIds.includes(match.id),
            );
            const contributors = new Set(submissions.map((item) => item.contributorId)).size;
            const categories = [...new Set(submissions.flatMap((item) => item.categories))];
            const evidenceCount = submissions.reduce(
              (total, submission) => total + submission.evidence.length,
              0,
            );

            return (
              <Card
                key={match.id}
                className="border-white/[0.07] bg-[#0d0f13]/95 shadow-none"
              >
                <CardContent className="p-0">
                  <div className="grid gap-5 p-5 lg:grid-cols-[1fr_auto] lg:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="font-mono text-sm font-semibold text-zinc-100">
                          {match.externalMatchId ?? "No reliable external match ID"}
                        </h2>
                        <Badge
                          variant="outline"
                          className="border-emerald-400/20 bg-emerald-400/10 font-mono text-[0.65rem] uppercase text-emerald-300"
                        >
                          <CheckCircle2 className="size-3" />
                          Deduplicated
                        </Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-500">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays className="size-3.5 text-zinc-600" />
                          {new Intl.DateTimeFormat("en", {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                            timeZone: "UTC",
                          }).format(new Date(match.matchDate))}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPinned className="size-3.5 text-zinc-600" />
                          {match.map}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Swords className="size-3.5 text-zinc-600" />
                          {match.gameMode}
                        </span>
                        <span>{match.region}</span>
                      </div>
                      <div className="mt-4">
                        <CategoryTags categories={categories} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="min-w-24 rounded-xl bg-white/[0.025] p-3 text-center">
                        <p className="text-lg font-semibold text-zinc-200">{submissions.length}</p>
                        <p className="mt-1 text-[0.68rem] text-zinc-600">Submissions</p>
                      </div>
                      <div className="min-w-24 rounded-xl bg-white/[0.025] p-3 text-center">
                        <p className="text-lg font-semibold text-zinc-200">{contributors}</p>
                        <p className="mt-1 text-[0.68rem] text-zinc-600">Contributors</p>
                      </div>
                      <div className="min-w-24 rounded-xl bg-white/[0.025] p-3 text-center">
                        <p className="text-lg font-semibold text-zinc-200">{evidenceCount}</p>
                        <p className="mt-1 text-[0.68rem] text-zinc-600">Attachments</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 border-t border-white/[0.06] bg-white/[0.012] px-5 py-4 md:grid-cols-2">
                    <div>
                      <p className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-500">
                        <Fingerprint className="size-3.5" />
                        Observed identifiers
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {match.players.map((player) => (
                          <Link
                            key={`${match.id}-${player.playerId}`}
                            href={`/players/${player.playerId}`}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-1.5 font-mono text-xs text-zinc-300 hover:border-cyan-400/20 hover:text-cyan-300"
                          >
                            {player.displayIdentifier} · {player.hero}
                          </Link>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-500">
                        <FileStack className="size-3.5" />
                        Linked submission records
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {submissions.map((submission) => (
                          <Link
                            key={submission.id}
                            href={`/evidence?record=${submission.reference}`}
                            className="rounded-lg border border-cyan-400/10 bg-cyan-400/[0.035] px-2.5 py-1.5 font-mono text-xs text-cyan-300 hover:bg-cyan-400/[0.07]"
                          >
                            {submission.reference}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

