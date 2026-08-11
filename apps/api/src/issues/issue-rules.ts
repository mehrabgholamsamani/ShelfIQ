import type { IssueSeverity, IssueType } from "@prisma/client";

export interface TargetSnapshot {
  productId: string;
  productName: string;
  required: boolean;
  targetFacings: number;
}
export interface ObservationSnapshot {
  productId: string;
  facings: number;
  owned: boolean;
}
export interface IssueRuleResult {
  dedupKey: string;
  type: IssueType;
  severity: IssueSeverity;
  productId: string | null;
  categoryId: string | null;
  observedValue: number;
  targetValue: number;
  message: string;
}
export interface IssueRuleInput {
  storeId: string;
  categoryId: string;
  targets: TargetSnapshot[];
  observations: ObservationSnapshot[];
  shelfShareTarget?: number;
}

const severityForGap = (observed: number, target: number): IssueSeverity => {
  if (target <= 0) return "LOW";
  const ratio = observed / target;
  return ratio === 0
    ? "CRITICAL"
    : ratio < 0.5
      ? "HIGH"
      : ratio < 0.8
        ? "MEDIUM"
        : "LOW";
};
const productKey = (storeId: string, type: IssueType, productId: string) =>
  `${storeId}:${type}:product:${productId}`;

export function detectShelfIssues(input: IssueRuleInput): IssueRuleResult[] {
  const observed = new Map<string, number>();
  for (const row of input.observations)
    observed.set(
      row.productId,
      (observed.get(row.productId) ?? 0) + row.facings,
    );
  const issues: IssueRuleResult[] = [];
  for (const target of input.targets) {
    const facings = observed.get(target.productId) ?? 0;
    if (target.required && facings === 0) {
      issues.push({
        dedupKey: productKey(input.storeId, "OUT_OF_STOCK", target.productId),
        type: "OUT_OF_STOCK",
        severity: "CRITICAL",
        productId: target.productId,
        categoryId: input.categoryId,
        observedValue: 0,
        targetValue: target.targetFacings,
        message: `${target.productName} was not detected.`,
      });
      issues.push({
        dedupKey: productKey(input.storeId, "ASSORTMENT_GAP", target.productId),
        type: "ASSORTMENT_GAP",
        severity: "HIGH",
        productId: target.productId,
        categoryId: input.categoryId,
        observedValue: 0,
        targetValue: 1,
        message: `Required assortment product ${target.productName} is missing.`,
      });
    } else if (facings < target.targetFacings) {
      issues.push({
        dedupKey: productKey(input.storeId, "LOW_FACINGS", target.productId),
        type: "LOW_FACINGS",
        severity: severityForGap(facings, target.targetFacings),
        productId: target.productId,
        categoryId: input.categoryId,
        observedValue: facings,
        targetValue: target.targetFacings,
        message: `${target.productName} has ${facings} observed / ${target.targetFacings} target facings.`,
      });
    }
  }
  const totalFacings = input.observations.reduce(
    (sum, row) => sum + row.facings,
    0,
  );
  const ownedFacings = input.observations
    .filter((row) => row.owned)
    .reduce((sum, row) => sum + row.facings, 0);
  const shelfShare = totalFacings > 0 ? (ownedFacings / totalFacings) * 100 : 0;
  const shelfShareTarget = input.shelfShareTarget ?? 35;
  if (shelfShare < shelfShareTarget - 5)
    issues.push({
      dedupKey: `${input.storeId}:SHELF_SHARE_GAP:category:${input.categoryId}`,
      type: "SHELF_SHARE_GAP",
      severity: severityForGap(shelfShare, shelfShareTarget),
      productId: null,
      categoryId: input.categoryId,
      observedValue: shelfShare,
      targetValue: shelfShareTarget,
      message: `Shelf share is ${shelfShare.toFixed(1)}% against a ${shelfShareTarget}% target.`,
    });
  return issues;
}

export const uniqueIssueResults = (
  issues: IssueRuleResult[],
): IssueRuleResult[] => [
  ...new Map(issues.map((issue) => [issue.dedupKey, issue])).values(),
];
