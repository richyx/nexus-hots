import {
  INCIDENT_LABELS,
  REGIONS,
  type EvidenceKind,
  type IncidentCategory,
} from "@/lib/domain";
import type { RepositorySnapshot } from "@/lib/repository";

export interface DashboardMetricSet {
  submissions: number;
  uniqueMatches: number;
  observedPlayers: number;
  replays: number;
  screenshots: number;
  videos: number;
}

export interface TrendPoint {
  date: string;
  submissions: number;
  uniqueMatches: number;
}

export interface DistributionPoint {
  name: string;
  value: number;
}

const countEvidence = (snapshot: RepositorySnapshot, kind: EvidenceKind) =>
  snapshot.submissions.reduce(
    (total, submission) =>
      total + submission.evidence.filter((evidence) => evidence.kind === kind).length,
    0,
  );

export function buildDashboardData(snapshot: RepositorySnapshot) {
  const daily = new Map<string, { submissions: number; matchIds: Set<string> }>();
  for (const submission of snapshot.submissions) {
    const date = submission.createdAt.slice(0, 10);
    const current = daily.get(date) ?? { submissions: 0, matchIds: new Set<string>() };
    current.submissions += 1;
    submission.matchIds.forEach((matchId) => current.matchIds.add(matchId));
    daily.set(date, current);
  }

  const submissionsOverTime: TrendPoint[] = [...daily.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-6)
    .map(([date, value]) => ({
      date: new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${date}T00:00:00Z`)),
      submissions: value.submissions,
      uniqueMatches: value.matchIds.size,
    }));

  const categoryCounts = new Map<IncidentCategory, number>();
  for (const category of snapshot.submissions.flatMap((submission) => submission.categories)) {
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
  }
  const categoryDistribution: DistributionPoint[] = [...categoryCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 6)
    .map(([category, value]) => ({ name: INCIDENT_LABELS[category], value }));

  const regionDistribution: DistributionPoint[] = REGIONS.map((region) => ({
    name: region,
    value: snapshot.submissions.filter((submission) => submission.region === region).length,
  }));

  const metrics: DashboardMetricSet = {
    submissions: snapshot.submissions.length,
    uniqueMatches: snapshot.matches.length,
    observedPlayers: snapshot.players.length,
    replays: countEvidence(snapshot, "replay"),
    screenshots: countEvidence(snapshot, "screenshot"),
    videos: countEvidence(snapshot, "video"),
  };

  return {
    metrics,
    submissionsOverTime:
      submissionsOverTime.length > 0
        ? submissionsOverTime
        : [{ date: "No data", submissions: 0, uniqueMatches: 0 }],
    categoryDistribution:
      categoryDistribution.length > 0
        ? categoryDistribution
        : [{ name: "No data", value: 0 }],
    regionDistribution,
  };
}

