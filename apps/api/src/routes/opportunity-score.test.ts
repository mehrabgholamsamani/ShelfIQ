import { describe, expect, it } from "vitest";
import {
  aggregateStoreOpportunity,
  calculateOpportunityScore,
} from "./opportunity-score.js";

describe("explainable opportunity scoring", () => {
  it("returns bounded additive components and deterministic reasons", () => {
    const result = calculateOpportunityScore(
      {
        type: "OUT_OF_STOCK",
        severity: "CRITICAL",
        occurrenceCount: 3,
        observedValue: 0,
        targetValue: 4,
        lastSeenAt: new Date("2026-08-11T09:00:00Z"),
        storePriorityWeight: 0.9,
        productPriorityWeight: 0.8,
        productName: "NorthPeak Zero",
      },
      new Date("2026-08-11T10:00:00Z"),
    );
    expect(result.score).toBe(96.5);
    expect(result.components).toEqual({
      severity: 30,
      persistence: 20,
      gap: 20,
      storePriority: 13.5,
      productPriority: 8,
      recency: 5,
    });
    expect(result.reasons).toContain("Repeated across 3 observations");
  });
  it("discounts additional issues instead of summing without limit", () => {
    const score = (value: number) => ({
      score: value,
      label: "High Priority" as const,
      components: {
        severity: 0,
        persistence: 0,
        gap: 0,
        storePriority: 0,
        productPriority: 0,
        recency: 0,
      },
      reasons: ["Reason"],
    });
    expect(
      aggregateStoreOpportunity([score(80), score(60), score(40), score(30)])
        .score,
    ).toBe(96);
  });
});
