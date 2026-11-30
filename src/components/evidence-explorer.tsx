"use client";

import { CalendarDays, Filter, RotateCcw, Search, Swords, Users } from "lucide-react";
import { useMemo, useState } from "react";

import {
  CategoryTags,
  EvidenceKindList,
  EvidencePrinciple,
  StatusBadge,
} from "@/components/nexus-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  INCIDENT_CATEGORIES,
  INCIDENT_LABELS,
  REGIONS,
  STATUS_LABELS,
  SUBMISSION_STATUSES,
  type EvidenceKind,
  type IncidentCategory,
  type ObservedPlayer,
  type Region,
  type Submission,
  type SubmissionStatus,
} from "@/lib/domain";

const selectClass =
  "h-9 rounded-lg border border-white/10 bg-[#111318] px-3 text-xs text-zinc-300 outline-none focus:border-cyan-400/40";

export function EvidenceExplorer({
  initialRecord,
  submissions,
  players,
}: {
  initialRecord?: string;
  submissions: Submission[];
  players: ObservedPlayer[];
}) {
  const [search, setSearch] = useState(initialRecord ?? "");
  const [region, setRegion] = useState<Region | "all">("all");
  const [category, setCategory] = useState<IncidentCategory | "all">("all");
  const [status, setStatus] = useState<SubmissionStatus | "all">("all");
  const [evidenceType, setEvidenceType] = useState<EvidenceKind | "all">("all");
  const [matchDate, setMatchDate] = useState("");
  const [submissionDate, setSubmissionDate] = useState("");

  const results = useMemo(() => {
    const query = search.trim().toLowerCase();
    return submissions.filter((submission) => {
      const playerNames = submission.playerIds
        .map((playerId) => players.find((player) => player.id === playerId)?.displayIdentifier)
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchDates = submission.matchIds.map((matchId) => {
        const timelineItem = players
          .flatMap((player) => player.timeline)
          .find((item) => item.matchId === matchId);
        return timelineItem?.matchDate.slice(0, 10);
      });

      return (
        (!query ||
          submission.reference.toLowerCase().includes(query) ||
          playerNames.includes(query) ||
          submission.description.toLowerCase().includes(query)) &&
        (region === "all" || submission.region === region) &&
        (category === "all" || submission.categories.includes(category)) &&
        (status === "all" || submission.status === status) &&
        (evidenceType === "all" ||
          submission.evidence.some((item) => item.kind === evidenceType)) &&
        (!matchDate || matchDates.includes(matchDate)) &&
        (!submissionDate || submission.createdAt.slice(0, 10) === submissionDate)
      );
    });
  }, [
    category,
    evidenceType,
    matchDate,
    players,
    region,
    search,
    status,
    submissionDate,
    submissions,
  ]);

  const uniqueMatches = new Set(results.flatMap((submission) => submission.matchIds)).size;
  const uniqueContributors = new Set(results.map((submission) => submission.contributorId)).size;

  const reset = () => {
    setSearch("");
    setRegion("all");
    setCategory("all");
    setStatus("all");
    setEvidenceType("all");
    setMatchDate("");
    setSubmissionDate("");
  };

  return (
    <div className="space-y-5">
      <Card className="border-white/[0.07] bg-[#0d0f13]/95 shadow-none">
        <CardContent className="space-y-4 p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
            <Filter className="size-3.5" />
            Research filters
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="relative xl:col-span-2">
              <span className="sr-only">Search evidence</span>
              <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-600" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Player identifier, record ID, or description"
                className="h-9 border-white/10 bg-white/[0.035] pl-9 text-sm"
              />
            </label>
            <select
              aria-label="Region"
              className={selectClass}
              value={region}
              onChange={(event) => setRegion(event.target.value as Region | "all")}
            >
              <option value="all">All regions</option>
              {REGIONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              aria-label="Submission status"
              className={selectClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as SubmissionStatus | "all")}
            >
              <option value="all">All statuses</option>
              {SUBMISSION_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {STATUS_LABELS[item]}
                </option>
              ))}
            </select>
            <select
              aria-label="Incident category"
              className={selectClass}
              value={category}
              onChange={(event) => setCategory(event.target.value as IncidentCategory | "all")}
            >
              <option value="all">All topics</option>
              {INCIDENT_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {INCIDENT_LABELS[item]}
                </option>
              ))}
            </select>
            <select
              aria-label="Evidence type"
              className={selectClass}
              value={evidenceType}
              onChange={(event) => setEvidenceType(event.target.value as EvidenceKind | "all")}
            >
              <option value="all">All evidence types</option>
              <option value="replay">Replay</option>
              <option value="screenshot">Screenshot</option>
              <option value="video">Video</option>
              <option value="external_url">External URL</option>
            </select>
            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3">
              <span className="shrink-0 text-[0.68rem] text-zinc-600">Match</span>
              <input
                type="date"
                aria-label="Match date"
                value={matchDate}
                onChange={(event) => setMatchDate(event.target.value)}
                className="h-8 min-w-0 flex-1 bg-transparent text-xs text-zinc-400 outline-none"
              />
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3">
              <span className="shrink-0 text-[0.68rem] text-zinc-600">Submitted</span>
              <input
                type="date"
                aria-label="Submission date"
                value={submissionDate}
                onChange={(event) => setSubmissionDate(event.target.value)}
                className="h-8 min-w-0 flex-1 bg-transparent text-xs text-zinc-400 outline-none"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
            <div className="flex flex-wrap gap-4 text-xs text-zinc-500">
              <span className="flex items-center gap-1.5">
                <Search className="size-3.5 text-cyan-300" />
                {results.length} submissions
              </span>
              <span className="flex items-center gap-1.5">
                <Swords className="size-3.5 text-violet-300" />
                {uniqueMatches} unique matches
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="size-3.5 text-emerald-300" />
                {uniqueContributors} contributors
              </span>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={reset}>
              <RotateCcw className="size-3.5" />
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center">
          <Search className="mx-auto size-6 text-zinc-700" />
          <p className="mt-3 text-sm text-zinc-400">No evidence records match these filters.</p>
          <Button className="mt-4" variant="outline" onClick={reset}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((submission) => {
            const recordPlayers = submission.playerIds
              .map((playerId) => players.find((player) => player.id === playerId))
              .filter(Boolean);

            return (
              <article
                key={submission.id}
                id={submission.reference}
                className="rounded-2xl border border-white/[0.07] bg-[#0d0f13]/95"
              >
                <div className="flex flex-col gap-4 border-b border-white/[0.06] px-5 py-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-mono text-sm font-semibold text-cyan-300">
                        {submission.reference}
                      </h2>
                      <StatusBadge status={submission.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="size-3.5" />
                        Submitted{" "}
                        {new Intl.DateTimeFormat("en", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          timeZone: "UTC",
                        }).format(new Date(submission.createdAt))}
                      </span>
                      <span>{submission.region}</span>
                      <span>{submission.matchIds.length} linked match</span>
                    </div>
                  </div>
                  <CategoryTags categories={submission.categories} />
                </div>
                <div className="space-y-5 p-5">
                  <p className="text-sm leading-6 text-zinc-400">{submission.description}</p>
                  <div className="grid gap-3 xl:grid-cols-3">
                    <EvidencePrinciple title="Observed behavior" tone="observed">
                      {submission.observedFacts}
                    </EvidencePrinciple>
                    <EvidencePrinciple title="Evidence demonstrates" tone="interpretation">
                      {submission.evidenceDemonstrates}
                    </EvidencePrinciple>
                    <EvidencePrinciple title="Contributor hypothesis" tone="conclusion">
                      {submission.hypothesis || "No hypothesis supplied."}
                    </EvidencePrinciple>
                  </div>
                  <div className="flex flex-col gap-4 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                      {recordPlayers.map((player) => (
                        <span
                          key={player!.id}
                          className="rounded-lg bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-zinc-300"
                        >
                          {player!.displayIdentifier}
                        </span>
                      ))}
                    </div>
                    <EvidenceKindList kinds={submission.evidence.map((item) => item.kind)} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

