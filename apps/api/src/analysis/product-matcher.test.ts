import { describe, expect, it } from "vitest";
import { matchProduct, normalizeBoundingBox } from "./product-matcher.js";

const catalog = [
  {
    id: "p1",
    sku: "NP-ZER-330",
    name: "NorthPeak Zero 330ml",
    brand: "NorthPeak",
    aliases: ["north peak zero 330 ml"],
  },
];
describe("product matcher", () => {
  it("prioritizes an exact SKU and accepts a strong normalized name", () => {
    expect(
      matchProduct(
        {
          candidateSku: "np-zer-330",
          candidateProductName: null,
          confidence: 0.9,
          boundingBox: { x: 0, y: 0, width: 0.2, height: 0.2 },
          estimatedFacings: 2,
        },
        catalog,
      ).status,
    ).toBe("MATCHED");
    expect(
      matchProduct(
        {
          candidateSku: null,
          candidateProductName: "North Peak Zero 330 ml",
          confidence: 0.9,
          boundingBox: { x: 0, y: 0, width: 0.2, height: 0.2 },
          estimatedFacings: 2,
        },
        catalog,
      ).productId,
    ).toBe("p1");
  });
  it("does not silently map weak or low-confidence candidates", () => {
    expect(
      matchProduct(
        {
          candidateSku: null,
          candidateProductName: "Zero drink",
          confidence: 0.6,
          boundingBox: { x: 0, y: 0, width: 0.2, height: 0.2 },
          estimatedFacings: 1,
        },
        catalog,
      ).productId,
    ).toBeNull();
    expect(
      matchProduct(
        {
          candidateSku: null,
          candidateProductName: "Unknown berry",
          confidence: 0.95,
          boundingBox: { x: 0, y: 0, width: 0.2, height: 0.2 },
          estimatedFacings: 1,
        },
        catalog,
      ).status,
    ).toBe("UNMATCHED");
  });
  it("clamps boxes to the image boundary", () =>
    expect(
      normalizeBoundingBox({ x: 0.95, y: 0.9, width: 0.2, height: 0.3 }),
    ).toEqual({
      x: 0.95,
      y: 0.9,
      width: 0.050000000000000044,
      height: 0.09999999999999998,
    }));
});
