import type { Metadata } from "next";

import { EvidenceExplorer } from "@/components/evidence-explorer";
import { PageHeader } from "@/components/nexus-ui";
import { getRepositorySnapshot } from "@/lib/repository";

export const metadata: Metadata = {
  title: "Evidence Explorer",
  description:
    "Filter structured, unverified evidence records by observed identifier, match, region, topic, and evidence type.",
};

export default async function EvidencePage({
  searchParams,
}: {
  searchParams: Promise<{ record?: string | string[] }>;
}) {
  const { record } = await searchParams;
  const snapshot = await getRepositorySnapshot();
  return (
    <div className="nexus-grid min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1500px] space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          eyebrow="Internal research index"
          title="Evidence explorer"
          description="Search submissions without conflating record count, contributor count, and unique matches. Every record remains contextual and reviewable."
        />
        <EvidenceExplorer
          initialRecord={Array.isArray(record) ? record[0] : record}
          submissions={snapshot.submissions}
          players={snapshot.players}
        />
      </div>
    </div>
  );
}

