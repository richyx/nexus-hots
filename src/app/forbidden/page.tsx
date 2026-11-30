import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Reviewer Access Required",
};

export default function ForbiddenPage() {
  return (
    <div className="nexus-grid flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/15 bg-amber-400/[0.035] p-7 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-amber-400/10 text-amber-300">
          <ShieldX className="size-6" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold text-zinc-100">Reviewer access required</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          Your account is authenticated but does not have an approved reviewer profile. Private
          evidence remains unavailable. Ask an administrator to add your Auth user ID to
          <code className="mx-1 rounded bg-black/20 px-1.5 py-0.5 font-mono text-xs text-zinc-300">
            reviewer_profiles
          </code>
          .
        </p>
        <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-6" })}>
          Return to overview
        </Link>
      </div>
    </div>
  );
}

