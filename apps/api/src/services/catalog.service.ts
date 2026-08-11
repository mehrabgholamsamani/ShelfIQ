import type { PrismaClient } from "@prisma/client";
import {
  complianceState,
  roundMetric,
  type AnalyticsFilters,
  type LookupItem,
  type ProductCompliance,
  type ProductSummary,
  type ScanDetail,
  type StoreDetail,
  type StoreListItem,
  type StoresFilters,
  type TrendPoint,
  type VisitDetail,
  type VisitSummary,
} from "@shelfiq/shared";
import { NotFoundError } from "../errors.js";
import type { AnalyticsService } from "./analytics.service.js";
import { IssueService } from "../issues/issue.service.js";

export class CatalogService {
  private readonly issues: IssueService;
  constructor(
    private readonly db: PrismaClient,
    private readonly analytics: AnalyticsService,
  ) {
    this.issues = new IssueService(db);
  }

  async stores(filters: StoresFilters): Promise<StoreListItem[]> {
    let stores = await this.analytics.storeCompliance(filters);
    if (filters.search) {
      const term = filters.search.toLocaleLowerCase();
      stores = stores.filter((store) =>
        `${store.name} ${store.city} ${store.retailer}`
          .toLocaleLowerCase()
          .includes(term),
      );
    }
    if (filters.complianceMin !== undefined)
      stores = stores.filter(
        (store) => store.compliance >= filters.complianceMin!,
      );
    if (filters.complianceMax !== undefined)
      stores = stores.filter(
        (store) => store.compliance <= filters.complianceMax!,
      );
    return stores;
  }

  async store(id: string): Promise<StoreDetail> {
    const entity = await this.db.store.findUnique({
      where: { id },
      include: { retailer: true },
    });
    if (!entity) throw new NotFoundError("Store");
    const performance = (
      await this.analytics.storeCompliance({
        retailerId: entity.retailerId,
        region: entity.region,
      })
    ).find((item) => item.id === id);
    const latest = await this.db.visit.findFirst({
      where: { storeId: id, status: "COMPLETED" },
      orderBy: { visitedAt: "desc" },
      include: { shelfImages: { include: { detections: true } } },
    });
    const targets = await this.db.storeProductTarget.findMany({
      where: { storeId: id },
      include: { product: { include: { brand: true } } },
      orderBy: { product: { name: "asc" } },
    });
    const facingMap = new Map<string, number>();
    for (const detection of latest?.shelfImages.flatMap(
      (image) => image.detections,
    ) ?? []) {
      if (detection.productId)
        facingMap.set(
          detection.productId,
          (facingMap.get(detection.productId) ?? 0) + detection.facingCount,
        );
    }
    const productCompliance: ProductCompliance[] = targets.map((target) => {
      const observedFacings = facingMap.get(target.productId) ?? 0;
      const score =
        target.targetFacings > 0
          ? Math.min(100, (observedFacings / target.targetFacings) * 100)
          : 0;
      return {
        productId: target.productId,
        product: target.product.name,
        brand: target.product.brand.name,
        observedFacings,
        targetFacings: target.targetFacings,
        available: observedFacings > 0,
        status: complianceState(score),
      };
    });
    const visits = await this.analytics.recentVisits({}, 12, id);
    const trends: TrendPoint[] = [...visits].reverse().map((visit) => ({
      period: visit.visitedAt,
      compliance: visit.compliance,
      availability: roundMetric(
        (productCompliance.filter((row) => row.available).length /
          Math.max(productCompliance.length, 1)) *
          100,
      ),
      shelfShare: performance?.shelfShare ?? 0,
    }));
    const openIssues = (await this.issues.list({}, id)).filter(
      (issue) => issue.status !== "RESOLVED",
    );
    return {
      ...(performance ?? {
        id,
        name: entity.name,
        retailer: entity.retailer.name,
        retailerId: entity.retailerId,
        city: entity.city,
        region: entity.region,
        latitude: Number(entity.latitude),
        longitude: Number(entity.longitude),
        compliance: 0,
        availability: 0,
        shelfShare: 0,
        openGaps: targets.length,
        state: "CRITICAL",
        lastVisitAt: null,
      }),
      address: entity.address,
      productCompliance,
      trends,
      visits,
      openIssues,
    };
  }

  async visit(id: string): Promise<VisitDetail> {
    const visit = await this.db.visit.findUnique({
      where: { id },
      include: {
        store: true,
        shelfImages: { include: { _count: { select: { detections: true } } } },
      },
    });
    if (!visit) throw new NotFoundError("Visit");
    const facings = await this.db.detection.aggregate({
      where: { shelfImage: { visitId: id } },
      _sum: { facingCount: true },
    });
    return {
      id: visit.id,
      storeId: visit.storeId,
      storeName: visit.store.name,
      visitedAt: visit.visitedAt.toISOString(),
      status: visit.status,
      imageCount: visit.shelfImages.length,
      compliance: Math.min(100, (facings._sum.facingCount ?? 0) * 4),
      notes: visit.notes,
      scans: visit.shelfImages.map((scan) => ({
        id: scan.id,
        imageUrl: scan.imageUrl,
        processingStatus: scan.processingStatus,
        detectionCount: scan._count.detections,
      })),
    };
  }

  async scan(id: string): Promise<ScanDetail> {
    const scan = await this.db.shelfImage.findUnique({
      where: { id },
      include: {
        visit: { include: { store: true } },
        detections: {
          include: { product: { include: { brand: true } } },
          orderBy: { product: { name: "asc" } },
        },
      },
    });
    if (!scan) throw new NotFoundError("Scan");
    const targets = await this.db.storeProductTarget.findMany({
      where: { storeId: scan.visit.storeId },
    });
    const targetMap = new Map(
      targets.map((target) => [target.productId, target.targetFacings]),
    );
    const metrics =
      scan.availability === null ||
      scan.assortmentCompliance === null ||
      scan.facingCompliance === null ||
      scan.shelfShare === null
        ? null
        : {
            availability: Number(scan.availability),
            assortmentCompliance: Number(scan.assortmentCompliance),
            facingCompliance: Number(scan.facingCompliance),
            shelfShare: Number(scan.shelfShare),
          };
    const warnings = Array.isArray(scan.warnings)
      ? scan.warnings.filter(
          (warning): warning is string => typeof warning === "string",
        )
      : [];
    return {
      id: scan.id,
      visitId: scan.visitId,
      storeId: scan.visit.storeId,
      storeName: scan.visit.store.name,
      visitedAt: scan.visit.visitedAt.toISOString(),
      imageUrl: scan.imageUrl,
      processingStatus: scan.processingStatus,
      processedAt: scan.processedAt?.toISOString() ?? null,
      metrics,
      warnings,
      detections: scan.detections.map((detection) => {
        const targetFacings = detection.productId
          ? (targetMap.get(detection.productId) ?? 0)
          : 0;
        return {
          id: detection.id,
          product:
            detection.product?.name ??
            detection.candidateProductName ??
            "Unmatched product",
          brand: detection.product?.brand.name ?? "Unmatched",
          confidence: roundMetric(Number(detection.confidence) * 100),
          facings: detection.facingCount,
          targetFacings,
          status:
            detection.matchStatus === "UNMATCHED" ||
            detection.matchStatus === "LOW_CONFIDENCE"
              ? "WARNING"
              : targetFacings === 0
                ? "GOOD"
                : complianceState(
                    (detection.facingCount / targetFacings) * 100,
                  ),
          matchStatus: detection.matchStatus,
          candidateSku: detection.candidateSku,
          bbox: {
            x: Number(detection.bboxX),
            y: Number(detection.bboxY),
            width: Number(detection.bboxWidth),
            height: Number(detection.bboxHeight),
          },
        };
      }),
    };
  }

  async products(): Promise<ProductSummary[]> {
    const products = await this.db.product.findMany({
      include: { brand: true, category: true },
      orderBy: [{ brand: { isOwned: "desc" } }, { name: "asc" }],
    });
    return products.map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      brand: product.brand.name,
      brandId: product.brandId,
      category: product.category.name,
      categoryId: product.categoryId,
      sizeMl: product.sizeMl,
    }));
  }
  async categories(): Promise<LookupItem[]> {
    return this.db.category.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }
  async retailers(): Promise<LookupItem[]> {
    return this.db.retailer.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }
  async regions(): Promise<string[]> {
    const rows = await this.db.store.findMany({
      distinct: ["region"],
      select: { region: true },
      orderBy: { region: "asc" },
    });
    return rows.map((row) => row.region);
  }
  async storeVisits(
    id: string,
    filters: AnalyticsFilters,
  ): Promise<VisitSummary[]> {
    const exists = await this.db.store.count({ where: { id } });
    if (!exists) throw new NotFoundError("Store");
    return this.analytics.recentVisits(filters, 50, id);
  }
}
