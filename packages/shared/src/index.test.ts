import { describe, expect, it } from "vitest";
import { calculateMetrics, complianceState } from "./index.js";

describe("retail analytics formulas", () => {
  it("calculates capped facing compliance and weighted store compliance", () => {
    expect(calculateMetrics(4, 5, 12, 10, 12, 30)).toEqual({
      availability: 80,
      assortmentCompliance: 80,
      facingCompliance: 100,
      shelfShare: 40,
      storeCompliance: 78,
    });
  });
  it("returns zero for empty denominators and classifies thresholds", () => {
    expect(calculateMetrics(0, 0, 0, 0, 0, 0).storeCompliance).toBe(0);
    expect([
      complianceState(85),
      complianceState(70),
      complianceState(40),
    ]).toEqual(["GOOD", "WARNING", "CRITICAL"]);
  });
});
