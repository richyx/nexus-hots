import type { Metadata } from "next";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileSearch,
  FlaskConical,
  Scale,
  ShieldCheck,
} from "lucide-react";

import { EvidencePrinciple, PageHeader } from "@/components/nexus-ui";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "About & Methodology",
  description:
    "How Nexus separates observed behavior, community interpretation, and independently reviewed conclusions.",
};

const principles = [
  {
    icon: Archive,
    title: "Preserve originals",
    text: "Original files remain private. Client checksums identify submitted bytes, and replay-worker verification can independently confirm a processed copy. Derived metadata never replaces reported context.",
  },
  {
    icon: Scale,
    title: "Count the right unit",
    text: "Submissions, contributors, evidence files, observed identifiers, and unique matches are reported separately.",
  },
  {
    icon: FileSearch,
    title: "Make claims reviewable",
    text: "Timestamps and factual descriptions help another person reproduce the contributor’s observation.",
  },
  {
    icon: ShieldCheck,
    title: "Protect people by default",
    text: "Evidence and submitter details are private. Nexus does not publish accusations, blacklists, or guilt scores.",
  },
];

const workflow = [
  ["01", "Inspect", "A replay is parsed into bounded match facts, typed chat, disconnects, and score-screen context."],
  ["02", "Separate", "Every signal keeps its observed fact, interpretation, confidence, and caveat distinct."],
  ["03", "Review", "An independent reviewer records a private assessment without seeing other reviewers’ votes."],
  ["04", "Escalate carefully", "Only governed follow-up can compare reviews, request more evidence, or correct a record."],
];

export default function MethodologyPage() {
  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Mission and governance"
          title="Credible collection before conclusions"
          description="Nexus is infrastructure for community research into recurring gameplay-integrity and matchmaking issues—not a punishment system or public accusation platform."
          actions={
            <Link
              href="/inspect"
              className={buttonVariants({
                className: "bg-cyan-300 text-[#061014] hover:bg-cyan-200",
              })}
            >
              Inspect a replay
              <ArrowRight className="size-4" />
            </Link>
          }
        />

        <section>
          <div className="mb-5 max-w-2xl">
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.2em] text-zinc-600">
              A necessary distinction
            </p>
            <h2 className="mt-2 text-xl font-semibold text-zinc-100">
              Three layers of knowledge
            </h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <EvidencePrinciple title="1. Observed behavior" tone="observed">
              What a replay, screenshot, or recording directly shows: positions, actions, timing,
              chat, vision state, and match outcomes. Observation should be reproducible.
            </EvidencePrinciple>
            <EvidencePrinciple title="2. Community interpretation" tone="interpretation">
              Why a contributor thinks the observation is suspicious. This is a hypothesis that may
              be incomplete or wrong and must include plausible alternatives.
            </EvidencePrinciple>
            <EvidencePrinciple title="3. Verified conclusion" tone="conclusion">
              A finding that survives independent review and corroboration under a defined process.
              The MVP does not publish or automate such conclusions.
            </EvidencePrinciple>
          </div>
          <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4 text-sm leading-6 text-zinc-400">
            <Eye className="mr-2 inline size-4 text-cyan-300" />
            Example: reacting to an enemy in fog of war is an observation worth reviewing. It is
            not automatic proof of map hacking.
          </div>
        </section>

        <section>
          <div className="mb-5">
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.2em] text-zinc-600">
              Operating principles
            </p>
            <h2 className="mt-2 text-xl font-semibold text-zinc-100">Designed for restraint</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {principles.map((principle) => {
              const Icon = principle.icon;
              return (
                <Card
                  key={principle.title}
                  className="border-white/[0.07] bg-[#0d0f13]/95 shadow-none"
                >
                  <CardContent className="flex gap-4 p-5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300">
                      <Icon className="size-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-100">{principle.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-zinc-500">{principle.text}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section>
          <div className="mb-5">
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.2em] text-zinc-600">
              Evidence lifecycle
            </p>
            <h2 className="mt-2 text-xl font-semibold text-zinc-100">From intake to review</h2>
          </div>
          <div className="grid gap-3 lg:grid-cols-4">
            {workflow.map(([number, title, description]) => (
              <div
                key={number}
                className="relative rounded-xl border border-white/[0.07] bg-[#0d0f13]/95 p-5"
              >
                <span className="font-mono text-xs text-cyan-300">{number}</span>
                <h3 className="mt-4 text-sm font-semibold text-zinc-100">{title}</h3>
                <p className="mt-2 text-xs leading-5 text-zinc-500">{description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_.8fr]">
          <Card className="border-violet-400/15 bg-violet-400/[0.035] shadow-none">
            <CardContent className="p-6">
              <FlaskConical className="size-6 text-violet-300" />
              <h2 className="mt-5 text-lg font-semibold text-zinc-100">What Nexus can support</h2>
              <ul className="mt-4 space-y-3 text-sm text-zinc-400">
                {[
                  "Document recurring AFK, griefing, and feeding observations.",
                  "Preserve suspected fog-of-war and map-information anomalies for replay review.",
                  "Study coordinated throwing, party patterns, boosting, and smurfing hypotheses.",
                  "Measure systemic patterns without turning volume into a player reputation score.",
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-violet-300" />
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="border-rose-400/15 bg-rose-400/[0.03] shadow-none">
            <CardContent className="p-6">
              <Scale className="size-6 text-rose-300" />
              <h2 className="mt-5 text-lg font-semibold text-zinc-100">What Nexus will not do</h2>
              <ul className="mt-4 space-y-3 text-sm text-zinc-400">
                {[
                  "Publish unreviewed evidence or submitter identities.",
                  "Assign guilt, trust, risk, or reputation scores.",
                  "Create public blacklists or mass-reporting tools.",
                  "Automatically merge similar identifiers or infer account ownership.",
                ].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-rose-300" />
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}

