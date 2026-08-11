import { GoogleGenAI } from "@google/genai";
import {
  shelfAnalysisResultSchema,
  type ShelfAnalysisInput,
  type ShelfAnalysisResult,
} from "@shelfiq/shared";
import type { ShelfAnalyzer } from "./shelf-analyzer.js";

const responseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["detections", "warnings"],
  properties: {
    detections: {
      type: "array",
      maxItems: 100,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "candidateSku",
          "candidateProductName",
          "confidence",
          "boundingBox",
          "estimatedFacings",
        ],
        properties: {
          candidateSku: {
            type: ["string", "null"],
            description: "Exact known SKU when legible, otherwise null.",
          },
          candidateProductName: {
            type: ["string", "null"],
            description: "Visible product name, otherwise null.",
          },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          boundingBox: {
            type: "object",
            additionalProperties: false,
            required: ["x", "y", "width", "height"],
            properties: {
              x: { type: "number", minimum: 0, maximum: 1 },
              y: { type: "number", minimum: 0, maximum: 1 },
              width: { type: "number", minimum: 0.001, maximum: 1 },
              height: { type: "number", minimum: 0.001, maximum: 1 },
            },
          },
          estimatedFacings: { type: "integer", minimum: 1, maximum: 100 },
        },
      },
    },
    warnings: { type: "array", maxItems: 20, items: { type: "string" } },
  },
};

export class GeminiShelfAnalyzer implements ShelfAnalyzer {
  readonly source = "GEMINI" as const;
  private readonly client: GoogleGenAI;
  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    if (!apiKey)
      throw new Error("GEMINI_API_KEY is required when SHELF_ANALYZER=gemini");
    this.client = new GoogleGenAI({ apiKey });
  }

  async analyze(input: ShelfAnalysisInput): Promise<ShelfAnalysisResult> {
    const catalog = input.catalog
      .map((item) => `${item.sku} | ${item.brand} | ${item.name}`)
      .join("\n");
    const prompt = `Analyze this retail shelf image against only the known catalog below. Identify visible products, estimate horizontal facings, and return normalized 0..1 bounding boxes. Do not invent SKUs. Use null when a SKU or name is unreadable. This output is advisory and will be validated and matched by application code.\n\nKNOWN CATALOG:\n${catalog}`;
    const interaction = await this.client.interactions.create({
      model: this.model,
      input: [
        { type: "text", text: prompt },
        {
          type: "image",
          data: Buffer.from(input.image).toString("base64"),
          mime_type: input.mimeType,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: responseSchema,
      },
    });
    if (!interaction.output_text)
      throw new Error("Gemini returned no structured output");
    let decoded: unknown;
    try {
      decoded = JSON.parse(interaction.output_text);
    } catch {
      throw new Error("Gemini returned invalid JSON");
    }
    return shelfAnalysisResultSchema.parse(decoded);
  }
}
