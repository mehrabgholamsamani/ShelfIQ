import type { AppConfig } from "../config.js";
import { GeminiShelfAnalyzer } from "./gemini-shelf-analyzer.js";
import { MockShelfAnalyzer } from "./mock-shelf-analyzer.js";
import type { ShelfAnalyzer } from "./shelf-analyzer.js";

export function createAnalyzer(config: AppConfig): ShelfAnalyzer {
  return config.SHELF_ANALYZER === "gemini"
    ? new GeminiShelfAnalyzer(config.GEMINI_API_KEY ?? "", config.GEMINI_MODEL)
    : new MockShelfAnalyzer();
}
