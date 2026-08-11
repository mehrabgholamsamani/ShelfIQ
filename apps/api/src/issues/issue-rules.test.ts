import { describe, expect, it } from "vitest";
import { detectShelfIssues, uniqueIssueResults } from "./issue-rules.js";

describe("deterministic issue rules", () => {
  it("detects missing assortment, out of stock, low facings and shelf share gaps", () => {
    const results = detectShelfIssues({
      storeId: "s1",
      categoryId: "c1",
      targets: [
        {
          productId: "p1",
          productName: "NorthPeak Zero",
          required: true,
          targetFacings: 3,
        },
        {
          productId: "p2",
          productName: "NorthPeak Mango",
          required: true,
          targetFacings: 4,
        },
      ],
      observations: [
        { productId: "p2", facings: 2, owned: true },
        { productId: "competitor", facings: 10, owned: false },
      ],
    });
    expect(results.map((result) => result.type)).toEqual(
      expect.arrayContaining([
        "OUT_OF_STOCK",
        "ASSORTMENT_GAP",
        "LOW_FACINGS",
        "SHELF_SHARE_GAP",
      ]),
    );
    expect(
      results.find((result) => result.type === "OUT_OF_STOCK")?.severity,
    ).toBe("CRITICAL");
  });
  it("does not create gaps when targets and shelf share are met", () =>
    expect(
      detectShelfIssues({
        storeId: "s1",
        categoryId: "c1",
        targets: [
          {
            productId: "p1",
            productName: "Original",
            required: true,
            targetFacings: 2,
          },
        ],
        observations: [{ productId: "p1", facings: 3, owned: true }],
      }),
    ).toEqual([]));
  it("deduplicates repeated rule output by stable underlying-problem key", () => {
    const issue = {
      dedupKey: "s:LOW_FACINGS:product:p",
      type: "LOW_FACINGS" as const,
      severity: "MEDIUM" as const,
      productId: "p",
      categoryId: "c",
      observedValue: 1,
      targetValue: 3,
      message: "gap",
    };
    expect(
      uniqueIssueResults([issue, { ...issue, observedValue: 2 }]),
    ).toHaveLength(1);
  });
});
