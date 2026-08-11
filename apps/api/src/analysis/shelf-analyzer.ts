import type { ShelfAnalysisInput, ShelfAnalysisResult } from "@shelfiq/shared";

export interface ShelfAnalyzer {
  readonly source: "MOCK" | "GEMINI";
  analyze(input: ShelfAnalysisInput): Promise<ShelfAnalysisResult>;
}
