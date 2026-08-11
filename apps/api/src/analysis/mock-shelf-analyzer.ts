import {
  shelfAnalysisResultSchema,
  type ShelfAnalysisInput,
  type ShelfAnalysisResult,
} from "@shelfiq/shared";
import type { ShelfAnalyzer } from "./shelf-analyzer.js";

export class MockShelfAnalyzer implements ShelfAnalyzer {
  readonly source = "MOCK" as const;
  analyze(input: ShelfAnalysisInput): Promise<ShelfAnalysisResult> {
    // Verification mode represents the deterministic "shelf fixed" demo. Only
    // products targeted by this store are relevant, and every one must be
    // returned even when the wider category catalog contains more than 12 SKUs.
    const visible =
      input.mode === "VERIFICATION"
        ? input.catalog.filter((item) => item.targetFacings !== undefined)
        : input.catalog.filter((_item, index) => index % 5 !== 1).slice(0, 12);
    return Promise.resolve(
      shelfAnalysisResultSchema.parse({
        detections: visible.map((item, index) => ({
          candidateSku:
            input.mode === "VERIFICATION" || index !== 2 ? item.sku : null,
          candidateProductName:
            input.mode === "VERIFICATION" || index !== 2
              ? item.name
              : item.name.replace("NorthPeak", "North Peak"),
          confidence: 0.88 + (index % 8) * 0.012,
          boundingBox: {
            x: 0.04 + (index % 6) * 0.15,
            y: index < 6 ? 0.12 : 0.52,
            width: 0.11,
            height: 0.29,
          },
          estimatedFacings:
            input.mode === "VERIFICATION"
              ? Math.max(1, item.targetFacings ?? 1)
              : 1 + (index % 3),
        })),
        warnings: [
          `Mock analyzer used: deterministic ${input.mode === "VERIFICATION" ? "verification" : "demonstration"} data.`,
        ],
      }),
    );
  }
}
