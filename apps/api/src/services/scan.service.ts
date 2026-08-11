import type { AnalyzerSource, PrismaClient } from "@prisma/client";
import { fileTypeFromBuffer } from "file-type";
import type { ScanCreateResponse, ScanStatusResponse } from "@shelfiq/shared";
import { HttpError, NotFoundError } from "../errors.js";
import type {
  AcceptedImageMime,
  StorageProvider,
} from "../storage/image-storage.js";
import {
  structuredLogger,
  type StructuredLogger,
} from "../lib/structured-logger.js";

const allowed = new Set<AcceptedImageMime>([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
export interface CreateScanInput {
  storeId: string;
  categoryId: string;
  routeStopId?: string | undefined;
  claimedMimeType: string;
  data: Uint8Array;
}

export class ScanService {
  constructor(
    private readonly db: PrismaClient,
    private readonly storage: StorageProvider,
    private readonly analyzerSource: Exclude<AnalyzerSource, "SEEDED">,
    private readonly maxBytes: number,
    private readonly logger: StructuredLogger = structuredLogger,
  ) {}

  async create(input: CreateScanInput): Promise<ScanCreateResponse> {
    if (input.data.byteLength === 0)
      throw new HttpError(400, "EMPTY_FILE", "The image file is empty.");
    if (input.data.byteLength > this.maxBytes)
      throw new HttpError(
        413,
        "FILE_TOO_LARGE",
        `Images must be ${Math.floor(this.maxBytes / 1024 / 1024)} MB or smaller.`,
      );
    if (!allowed.has(input.claimedMimeType as AcceptedImageMime))
      throw new HttpError(
        415,
        "UNSUPPORTED_IMAGE",
        "Only JPEG, PNG, and WebP images are accepted.",
      );
    const detected = await fileTypeFromBuffer(input.data);
    if (
      !detected ||
      !allowed.has(detected.mime as AcceptedImageMime) ||
      detected.mime !== input.claimedMimeType
    )
      throw new HttpError(
        415,
        "INVALID_IMAGE_SIGNATURE",
        "The file contents do not match a supported image format.",
      );
    const [store, category] = await Promise.all([
      this.db.store.findUnique({
        where: { id: input.storeId },
        select: { id: true },
      }),
      this.db.category.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      }),
    ]);
    if (!store) throw new NotFoundError("Store");
    if (!category) throw new NotFoundError("Category");
    const routeStop = input.routeStopId
      ? await this.db.routeStop.findUnique({
          where: { id: input.routeStopId },
          include: {
            route: true,
            issues: {
              include: {
                issue: {
                  select: {
                    categoryId: true,
                    product: { select: { categoryId: true } },
                  },
                },
              },
            },
          },
        })
      : null;
    if (
      input.routeStopId &&
      (!routeStop || routeStop.storeId !== input.storeId)
    )
      throw new HttpError(
        400,
        "INVALID_ROUTE_STOP",
        "The verification stop does not belong to the selected store.",
      );
    if (
      routeStop &&
      (routeStop.status !== "ARRIVED" || routeStop.route.status !== "ACTIVE")
    )
      throw new HttpError(
        409,
        "ROUTE_STOP_NOT_READY",
        "Mark this active route stop as arrived before uploading verification evidence.",
      );
    if (
      routeStop &&
      !routeStop.issues.some(
        ({ issue }) =>
          (issue.categoryId ?? issue.product?.categoryId) === input.categoryId,
      )
    )
      throw new HttpError(
        400,
        "INVALID_VERIFICATION_CATEGORY",
        "The verification category must match an issue at this route stop.",
      );
    const stored = await this.storage.save(
      input.data,
      detected.mime as AcceptedImageMime,
    );
    try {
      const scan = await this.db.$transaction(async (tx) => {
        const visit = await tx.visit.create({
          data: {
            storeId: input.storeId,
            visitedAt: new Date(),
            status: "IN_PROGRESS",
            notes: routeStop
              ? "Smart Route verification shelf analysis"
              : "Shelf analysis upload",
          },
        });
        const created = await tx.shelfImage.create({
          data: {
            visitId: visit.id,
            categoryId: input.categoryId,
            imageUrl: stored.imageUrl,
            storagePath: stored.storagePath,
            imageMimeType: detected.mime,
            imageSizeBytes: input.data.byteLength,
            processingStatus: "QUEUED",
            progressStep: "QUEUED",
            analyzerSource: this.analyzerSource,
            analysisJob: { create: { status: "QUEUED" } },
          },
        });
        if (routeStop)
          await tx.routeStop.update({
            where: { id: routeStop.id },
            data: { verificationScanId: created.id },
          });
        return created;
      });
      this.logger.info("scan_created", {
        scanId: scan.id,
        storeId: input.storeId,
        analyzer: this.analyzerSource,
        verification: Boolean(routeStop),
      });
      return { scanId: scan.id, status: "QUEUED" };
    } catch (error) {
      await this.storage.remove(stored.storagePath);
      throw error;
    }
  }

  async status(id: string): Promise<ScanStatusResponse> {
    const scan = await this.db.shelfImage.findUnique({
      where: { id },
      select: {
        id: true,
        processingStatus: true,
        progressStep: true,
        createdAt: true,
        processedAt: true,
        safeError: true,
      },
    });
    if (!scan) throw new NotFoundError("Scan");
    return {
      scanId: scan.id,
      status: scan.processingStatus,
      progressStep: scan.progressStep,
      createdAt: scan.createdAt.toISOString(),
      processedAt: scan.processedAt?.toISOString() ?? null,
      error: scan.safeError,
    };
  }
}
