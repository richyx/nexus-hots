import type { Metadata } from "next";
import { LockKeyhole, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/nexus-ui";
import { SubmissionForm } from "@/components/submission-form";

export const metadata: Metadata = {
  title: "Submit Evidence",
  description:
    "Submit private, unverified Heroes of the Storm gameplay evidence for structured review.",
};

export default function SubmitPage() {
  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Public intake"
          title="Submit an evidence record"
          description="Document the observable event first, then explain your interpretation. Submissions are private and unverified until independently reviewed."
          actions={
            <div className="flex flex-col gap-2 text-xs text-zinc-500 sm:items-end">
              <span className="flex items-center gap-2">
                <LockKeyhole className="size-3.5 text-emerald-300" />
                Evidence private by default
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-3.5 text-cyan-300" />
                Pseudonymous submissions supported
              </span>
            </div>
          }
        />
        <div className="mt-8">
          <SubmissionForm />
        </div>
      </div>
    </div>
  );
}

