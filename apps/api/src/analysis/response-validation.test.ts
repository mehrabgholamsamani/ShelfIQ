import { describe, expect, it } from "vitest";
import { shelfAnalysisResultSchema } from "@shelfiq/shared";

describe("Gemini response validation", () => {
  it("accepts a bounded structured observation", () =>
    expect(
      shelfAnalysisResultSchema.safeParse({
        detections: [
          {
            candidateSku: "NP-ORG-330",
            candidateProductName: "NorthPeak Original",
            confidence: 0.93,
            boundingBox: { x: 0.1, y: 0.2, width: 0.1, height: 0.3 },
            estimatedFacings: 2,
          },
        ],
        warnings: [],
      }).success,
    ).toBe(true));
  it.each([
    {
      confidence: 1.2,
      boundingBox: { x: 0.1, y: 0.2, width: 0.1, height: 0.3 },
      estimatedFacings: 2,
    },
    {
      confidence: 0.8,
      boundingBox: { x: -1, y: 0.2, width: 0.1, height: 0.3 },
      estimatedFacings: 2,
    },
    {
      confidence: 0.8,
      boundingBox: { x: 0.1, y: 0.2, width: 0.1, height: 0.3 },
      estimatedFacings: 0,
    },
  ])("rejects malformed model values", (invalid) =>
    expect(
      shelfAnalysisResultSchema.safeParse({
        detections: [
          { candidateSku: "x", candidateProductName: null, ...invalid },
        ],
        warnings: [],
      }).success,
    ).toBe(false),
  );
});
