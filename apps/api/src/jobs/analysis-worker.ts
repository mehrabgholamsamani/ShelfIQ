import type { PrismaClient } from "@prisma/client";
import {
  calculateMetrics,
  shelfAnalysisResultSchema,
  type ShelfCatalogItem,
} from "@shelfiq/shared";
import { ZodError } from "zod";
import {
  matchProduct,
  normalizeBoundingBox,
} from "../analysis/product-matcher.js";
import type { ShelfAnalyzer } from "../analysis/shelf-analyzer.js";
import { IssueService } from "../issues/issue.service.js";
import { detectShelfIssues } from "../issues/issue-rules.js";
import type { StorageProvider } from "../storage/image-storage.js";
import type { ClaimedJob, JobQueue } from "./job-queue.js";
import {
  structuredLogger,
  type StructuredLogger,
} from "../lib/structured-logger.js";

interface PreparedDetection {
  productId: string | null;
  matchStatus: "MATCHED" | "LOW_CONFIDENCE" | "UNMATCHED";
  candidateSku: string | null;
  candidateProductName: string | null;
  confidence: number;
  bboxX: number;
  bboxY: number;
  bboxWidth: number;
  bboxHeight: number;
  facingCount: number;
}

export class AnalysisWorker {
  private readonly issues: IssueService;
  constructor(
    private readonly db: PrismaClient,
    private readonly queue: JobQueue,
    private readonly storage: StorageProvider,
    private readonly analyzer: ShelfAnalyzer,
    private readonly logger: StructuredLogger = structuredLogger,
  ) {
    this.issues = new IssueService(db);
  }

  async processNext(): Promise<boolean> {
    const job = await this.queue.claim();
    if (!job) return false;
    try {
      await this.process(job);
    } catch (error) {
      await this.fail(job, error);
    }
    return true;
  }

  private async process(job: ClaimedJob): Promise<void> {
    const scan = await this.db.shelfImage.findUnique({
      where: { id: job.scanId },
      include: { visit: true, category: true, verifiedRouteStop: true },
    });
    if (!scan?.storagePath || !scan.imageMimeType || !scan.categoryId)
      throw new Error("Uploaded scan metadata is incomplete");
    if (!["image/jpeg", "image/png", "image/webp"].includes(scan.imageMimeType))
      throw new Error("Stored image type is invalid");
    await this.db.shelfImage.update({
      where: { id: scan.id },
      data: {
        processingStatus: "PROCESSING",
        progressStep: "ANALYZING",
        safeError: null,
      },
    });
    this.logger.info("scan_processing_started", {
      scanId: scan.id,
      jobId: job.id,
      analyzer: this.analyzer.source,
      verification: Boolean(scan.verifiedRouteStop),
    });
    const products = await this.db.product.findMany({
      where: { categoryId: scan.categoryId, active: true },
      include: { brand: true, aliases: true },
    });
    const targets = await this.db.storeProductTarget.findMany({
      where: {
        storeId: scan.visit.storeId,
        product: { categoryId: scan.categoryId },
      },
      include: { product: true },
    });
    const targetMap = new Map(
      targets.map((target) => [target.productId, target.targetFacings]),
    );
    const catalog: ShelfCatalogItem[] = products.map((product) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      brand: product.brand.name,
      aliases: product.aliases.map((alias) => alias.normalizedName),
      targetFacings: targetMap.get(product.id),
    }));
    const image = await this.storage.read(scan.storagePath);
    const result = shelfAnalysisResultSchema.parse(
      await this.analyzer.analyze({
        image,
        mimeType: scan.imageMimeType as
          | "image/jpeg"
          | "image/png"
          | "image/webp",
        catalog,
        mode: scan.verifiedRouteStop ? "VERIFICATION" : "OBSERVATION",
      }),
    );
    await this.db.shelfImage.update({
      where: { id: scan.id },
      data: { progressStep: "MATCHING" },
    });
    const prepared = this.prepare(result.detections, catalog);
    await this.db.shelfImage.update({
      where: { id: scan.id },
      data: { progressStep: "CALCULATING" },
    });
    const productById = new Map(
      products.map((product) => [product.id, product]),
    );
    const facingsByProduct = new Map<string, number>();
    for (const detection of prepared)
      if (detection.productId)
        facingsByProduct.set(
          detection.productId,
          (facingsByProduct.get(detection.productId) ?? 0) +
            detection.facingCount,
        );
    const required = targets.filter((target) => target.required);
    const requiredDetected = required.filter(
      (target) => (facingsByProduct.get(target.productId) ?? 0) > 0,
    ).length;
    const targetFacings = targets.reduce(
      (sum, target) => sum + target.targetFacings,
      0,
    );
    const compliantFacings = targets.reduce(
      (sum, target) =>
        sum +
        Math.min(
          facingsByProduct.get(target.productId) ?? 0,
          target.targetFacings,
        ),
      0,
    );
    const totalFacings = prepared
      .filter((row) => row.productId)
      .reduce((sum, row) => sum + row.facingCount, 0);
    const ownFacings = prepared
      .filter(
        (row) => row.productId && productById.get(row.productId)?.brand.isOwned,
      )
      .reduce((sum, row) => sum + row.facingCount, 0);
    const metrics = calculateMetrics(
      requiredDetected,
      required.length,
      compliantFacings,
      targetFacings,
      ownFacings,
      totalFacings,
    );
    const ruleResults = detectShelfIssues({
      storeId: scan.visit.storeId,
      categoryId: scan.categoryId,
      targets: targets.map((target) => ({
        productId: target.productId,
        productName: target.product.name,
        required: target.required,
        targetFacings: target.targetFacings,
      })),
      observations: [...facingsByProduct].map(([productId, facings]) => ({
        productId,
        facings,
        owned: productById.get(productId)?.brand.isOwned ?? false,
      })),
    });

    await this.db.$transaction(async (tx) => {
      await tx.detection.deleteMany({ where: { shelfImageId: scan.id } });
      if (prepared.length)
        await tx.detection.createMany({
          data: prepared.map((row) => ({ shelfImageId: scan.id, ...row })),
        });
      await this.issues.record(
        tx,
        {
          id: scan.id,
          storeId: scan.visit.storeId,
          categoryId: scan.categoryId!,
          observedAt: scan.visit.visitedAt,
          verificationRouteStopId: scan.verifiedRouteStop?.id ?? null,
          productFacings: Object.fromEntries(facingsByProduct),
          shelfShare: metrics.shelfShare,
        },
        ruleResults,
      );
      await tx.shelfImage.update({
        where: { id: scan.id },
        data: {
          processingStatus: "COMPLETED",
          progressStep: "COMPLETE",
          processedAt: new Date(),
          availability: metrics.availability,
          assortmentCompliance: metrics.assortmentCompliance,
          facingCompliance: metrics.facingCompliance,
          shelfShare: metrics.shelfShare,
          warnings: result.warnings,
          safeError: null,
        },
      });
      await tx.visit.update({
        where: { id: scan.visitId },
        data: { status: "COMPLETED" },
      });
      await tx.analysisJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          finishedAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          errorCode: null,
          errorReason: null,
        },
      });
    });
    this.logger.info("scan_completed", {
      scanId: scan.id,
      jobId: job.id,
      detections: prepared.length,
      issuesDetected: ruleResults.length,
      verification: Boolean(scan.verifiedRouteStop),
    });
  }

  private prepare(
    detections: ReturnType<
      typeof shelfAnalysisResultSchema.parse
    >["detections"],
    catalog: ShelfCatalogItem[],
  ): PreparedDetection[] {
    const rows: PreparedDetection[] = [];
    const matched = new Map<string, PreparedDetection>();
    for (const detection of detections) {
      const match = matchProduct(detection, catalog);
      const box = normalizeBoundingBox(detection.boundingBox);
      const row: PreparedDetection = {
        productId: match.productId,
        matchStatus: match.status,
        candidateSku: detection.candidateSku,
        candidateProductName: detection.candidateProductName,
        confidence: detection.confidence,
        bboxX: box.x,
        bboxY: box.y,
        bboxWidth: box.width,
        bboxHeight: box.height,
        facingCount: detection.estimatedFacings,
      };
      if (row.productId) {
        const existing = matched.get(row.productId);
        if (existing) {
          existing.facingCount += row.facingCount;
          existing.confidence = Math.max(existing.confidence, row.confidence);
        } else {
          matched.set(row.productId, row);
          rows.push(row);
        }
      } else rows.push(row);
    }
    return rows;
  }

  private async fail(job: ClaimedJob, error: unknown): Promise<void> {
    const nextRetry = job.retryCount + 1;
    const terminal = nextRetry >= job.maxRetries;
    const safe =
      error instanceof ZodError || error instanceof SyntaxError
        ? {
            code: "INVALID_ANALYSIS",
            reason: "The analyzer returned an invalid structured result.",
          }
        : error instanceof Error && /image|file|path/i.test(error.message)
          ? {
              code: "IMAGE_UNREADABLE",
              reason: "The uploaded image could not be read.",
            }
          : {
              code: "ANALYZER_UNAVAILABLE",
              reason: "Shelf analysis is temporarily unavailable.",
            };
    await this.db.$transaction([
      this.db.analysisJob.update({
        where: { id: job.id },
        data: {
          status: terminal ? "FAILED" : "QUEUED",
          retryCount: nextRetry,
          availableAt: new Date(Date.now() + 5000 * 2 ** job.retryCount),
          lockedAt: null,
          lockedBy: null,
          errorCode: safe.code,
          errorReason: safe.reason,
          ...(terminal ? { finishedAt: new Date() } : {}),
        },
      }),
      this.db.shelfImage.update({
        where: { id: job.scanId },
        data: {
          processingStatus: terminal ? "FAILED" : "QUEUED",
          progressStep: terminal ? "FAILED" : "QUEUED",
          safeError: terminal ? safe.reason : null,
        },
      }),
    ]);
    this.logger.error("scan_failed", {
      scanId: job.scanId,
      jobId: job.id,
      errorCode: safe.code,
      terminal,
      retryCount: nextRetry,
    });
  }
}
