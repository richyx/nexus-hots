import type { Metadata } from "next";
import { Eye, LockKeyhole, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/nexus-ui";
import { ReplayInspector } from "@/components/replay-inspector";

export const metadata: Metadata = {
  title: "Replay Inspector",
  description:
    "Turn a private Heroes of the Storm replay into a bounded, reviewer-ready evidence report.",
};

export default async function InspectPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const { demo } = await searchParams;
  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Fast evidence triage"
          title="Replay Inspector"
          description="Convert a replay into objective match facts and review-priority signals. The inspector shortens review time; it does not decide guilt."
          actions={
            <div className="flex flex-col gap-2 text-xs text-zinc-500 sm:items-end">
              <span className="flex items-center gap-2">
                <LockKeyhole className="size-3.5 text-emerald-300" />
                Temporary local processing
              </span>
              <span className="flex items-center gap-2">
                <Eye className="size-3.5 text-cyan-300" />
                Facts and interpretations separated
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-3.5 text-violet-300" />
                No public verdict or player list
              </span>
            </div>
          }
        />

        <div className="mt-8">
          <ReplayInspector initialDemo={demo === "1"} />
        </div>
      </div>
    </div>
  );
}

