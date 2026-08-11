import type { MatchStatus } from "@prisma/client";
import type { ModelDetection, ShelfCatalogItem } from "@shelfiq/shared";

export interface ProductMatch {
  status: MatchStatus;
  productId: string | null;
  similarity: number;
}
export const normalizeProductText = (value: string): string =>
  value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
const tokenSimilarity = (left: string, right: string): number => {
  const a = new Set(normalizeProductText(left).split(" ").filter(Boolean));
  const b = new Set(normalizeProductText(right).split(" ").filter(Boolean));
  if (!a.size || !b.size) return 0;
  const intersection = [...a].filter((token) => b.has(token)).length;
  return intersection / new Set([...a, ...b]).size;
};

export function matchProduct(
  detection: ModelDetection,
  catalog: ShelfCatalogItem[],
): ProductMatch {
  const normalizedSku = detection.candidateSku
    ? normalizeProductText(detection.candidateSku)
    : "";
  const skuMatch = normalizedSku
    ? catalog.find((item) => normalizeProductText(item.sku) === normalizedSku)
    : undefined;
  if (skuMatch && detection.confidence >= 0.55)
    return { status: "MATCHED", productId: skuMatch.id, similarity: 1 };
  const candidateName = detection.candidateProductName ?? "";
  const scored = catalog
    .map((item) => ({
      item,
      score: Math.max(
        tokenSimilarity(candidateName, item.name),
        ...item.aliases.map((alias) => tokenSimilarity(candidateName, alias)),
      ),
    }))
    .sort((a, b) => b.score - a.score)[0];
  if (scored && scored.score >= 0.8 && detection.confidence >= 0.72)
    return {
      status: "MATCHED",
      productId: scored.item.id,
      similarity: scored.score,
    };
  if (skuMatch || (scored && scored.score >= 0.55))
    return {
      status: "LOW_CONFIDENCE",
      productId: null,
      similarity: skuMatch ? 1 : scored!.score,
    };
  return {
    status: "UNMATCHED",
    productId: null,
    similarity: scored?.score ?? 0,
  };
}

export const normalizeBoundingBox = (box: ModelDetection["boundingBox"]) => ({
  x: Math.max(0, Math.min(1, box.x)),
  y: Math.max(0, Math.min(1, box.y)),
  width: Math.max(
    0.001,
    Math.min(box.width, 1 - Math.max(0, Math.min(1, box.x))),
  ),
  height: Math.max(
    0.001,
    Math.min(box.height, 1 - Math.max(0, Math.min(1, box.y))),
  ),
});
