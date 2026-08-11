import { roundMetric, type OpportunityScore } from "@shelfiq/shared";

export interface OpportunityIssueInput {
  type: "OUT_OF_STOCK" | "LOW_FACINGS" | "ASSORTMENT_GAP" | "SHELF_SHARE_GAP";
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  occurrenceCount: number;
  observedValue: number | null;
  targetValue: number | null;
  lastSeenAt: Date;
  storePriorityWeight: number;
  productPriorityWeight: number | null;
  productName: string | null;
}

const severityFactor = {
  LOW: 0.25,
  MEDIUM: 0.5,
  HIGH: 0.75,
  CRITICAL: 1,
} as const;
const label = (score: number): OpportunityScore["label"] =>
  score >= 75
    ? "High Priority"
    : score >= 45
      ? "Medium Priority"
      : "Low Priority";

export function calculateOpportunityScore(
  input: OpportunityIssueInput,
  now = new Date(),
): OpportunityScore {
  const observed = input.observedValue ?? 0;
  const target = input.targetValue ?? 0;
  const gapRatio =
    target > 0 ? Math.max(0, Math.min(1, (target - observed) / target)) : 0;
  const ageDays = Math.max(
    0,
    (now.getTime() - input.lastSeenAt.getTime()) / 86_400_000,
  );
  const components = {
    severity: roundMetric(30 * severityFactor[input.severity]),
    persistence: roundMetric(20 * Math.min(1, input.occurrenceCount / 3)),
    gap: roundMetric(20 * gapRatio),
    storePriority: roundMetric(
      15 * Math.max(0, Math.min(1, input.storePriorityWeight)),
    ),
    productPriority: roundMetric(
      10 * Math.max(0, Math.min(1, input.productPriorityWeight ?? 0.5)),
    ),
    recency: roundMetric(5 * Math.max(0, 1 - ageDays / 30)),
  };
  const score = roundMetric(
    Math.min(
      100,
      Object.values(components).reduce((sum, value) => sum + value, 0),
    ),
  );
  const subject = input.productName ?? "Category execution";
  const reasons: string[] = [];
  if (input.type === "OUT_OF_STOCK")
    reasons.push(`Critical out-of-stock: ${subject}`);
  else
    reasons.push(
      `${input.severity.charAt(0)}${input.severity.slice(1).toLowerCase()} ${input.type.toLowerCase().replaceAll("_", " ")}`,
    );
  if (input.occurrenceCount >= 2)
    reasons.push(`Repeated across ${input.occurrenceCount} observations`);
  if (gapRatio >= 0.5 && target > 0)
    reasons.push(
      `Large target gap: ${roundMetric(observed)} observed / ${roundMetric(target)} target`,
    );
  if (
    input.productPriorityWeight !== null &&
    input.productPriorityWeight >= 0.7
  )
    reasons.push("High-priority product affected");
  if (input.storePriorityWeight >= 0.7) reasons.push("High-priority store");
  if (ageDays < 1) reasons.push("Seen today");
  else if (ageDays <= 7) reasons.push("Seen in the last 7 days");
  return { score, label: label(score), components, reasons };
}

export function aggregateStoreOpportunity(issueScores: OpportunityScore[]): {
  score: number;
  reasons: string[];
} {
  const ranked = [...issueScores].sort(
    (left, right) => right.score - left.score,
  );
  if (!ranked.length) return { score: 0, reasons: [] };
  const score = roundMetric(
    Math.min(
      100,
      ranked[0]!.score +
        (ranked[1]?.score ?? 0) * 0.2 +
        (ranked[2]?.score ?? 0) * 0.1,
    ),
  );
  const reasons = [...ranked[0]!.reasons];
  if (ranked.length > 1)
    reasons.push(
      `${ranked.length} unresolved issues create additional visit value`,
    );
  return { score, reasons: [...new Set(reasons)].slice(0, 5) };
}
