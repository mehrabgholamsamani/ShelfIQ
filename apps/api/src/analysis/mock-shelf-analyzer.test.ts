import { describe, expect, it } from "vitest";
import { MockShelfAnalyzer } from "./mock-shelf-analyzer.js";

describe("MockShelfAnalyzer verification mode", () => {
  it("returns every store target at its target facings", async () => {
    const catalog = Array.from({ length: 15 }, (_, index) => ({
      id: `p-${index}`,
      sku: `SKU-${index}`,
      name: `Product ${index}`,
      brand: index < 2 ? "NorthPeak" : "Competitor",
      aliases: [],
      ...(index === 1 || index === 7 || index === 14
        ? { targetFacings: index === 1 ? 4 : index === 7 ? 3 : 2 }
        : {}),
    }));

    const result = await new MockShelfAnalyzer().analyze({
      image: Buffer.from("image"),
      mimeType: "image/png",
      catalog,
      mode: "VERIFICATION",
    });

    expect(result.detections.map((item) => item.candidateSku)).toEqual([
      "SKU-1",
      "SKU-7",
      "SKU-14",
    ]);
    expect(result.detections.map((item) => item.estimatedFacings)).toEqual([
      4, 3, 2,
    ]);
  });
});
