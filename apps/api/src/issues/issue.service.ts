import type { Prisma, PrismaClient } from "@prisma/client";
import type { IssueDetail, IssueFilters, IssueSummary } from "@shelfiq/shared";
import { NotFoundError } from "../errors.js";
import type { IssueRuleResult } from "./issue-rules.js";
import { calculateOpportunityScore } from "../routes/opportunity-score.js";
import {
  structuredLogger,
  type StructuredLogger,
} from "../lib/structured-logger.js";

type Transaction = Prisma.TransactionClient;
export class IssueService {
  constructor(
    private readonly db: PrismaClient,
    private readonly logger: StructuredLogger = structuredLogger,
  ) {}

  async record(
    tx: Transaction,
    scan: {
      id: string;
      storeId: string;
      categoryId: string;
      observedAt: Date;
      verificationRouteStopId?: string | null;
      productFacings?: Record<string, number>;
      shelfShare?: number;
    },
    ruleResults: IssueRuleResult[],
  ): Promise<void> {
    const activeKeys = new Set(ruleResults.map((result) => result.dedupKey));
    for (const result of ruleResults) {
      const existing = await tx.issue.findUnique({
        where: { dedupKey: result.dedupKey },
        include: {
          events: { where: { scanId: scan.id }, select: { id: true } },
        },
      });
      if (existing?.events.length) continue;
      const issue = existing
        ? await tx.issue.update({
            where: { id: existing.id },
            data: {
              sourceScanId: scan.id,
              severity: result.severity,
              status: "OPEN",
              observedValue: result.observedValue,
              targetValue: result.targetValue,
              lastSeenAt: scan.observedAt,
              occurrenceCount: { increment: 1 },
            },
          })
        : await tx.issue.create({
            data: {
              dedupKey: result.dedupKey,
              storeId: scan.storeId,
              productId: result.productId,
              categoryId: result.categoryId,
              sourceScanId: scan.id,
              type: result.type,
              severity: result.severity,
              observedValue: result.observedValue,
              targetValue: result.targetValue,
              firstSeenAt: scan.observedAt,
              lastSeenAt: scan.observedAt,
            },
          });
      const verification = Boolean(scan.verificationRouteStopId);
      await tx.issueEvent.create({
        data: {
          issueId: issue.id,
          scanId: scan.id,
          routeStopId: scan.verificationRouteStopId ?? null,
          type: verification ? "VERIFICATION_SCAN" : "DETECTED",
          observedValue: result.observedValue,
          targetValue: result.targetValue,
          beforeValue: verification ? (existing?.observedValue ?? null) : null,
          afterValue: verification ? result.observedValue : null,
          message: verification
            ? `Verification did not yet resolve the issue. ${result.message}`
            : result.message,
        },
      });
      if (!existing)
        this.logger.info("issue_created", {
          issueId: issue.id,
          scanId: scan.id,
          storeId: scan.storeId,
          type: result.type,
          severity: result.severity,
        });
    }
    const resolved = await tx.issue.findMany({
      where: {
        storeId: scan.storeId,
        categoryId: scan.categoryId,
        status: { in: ["OPEN", "ASSIGNED"] },
        ...(activeKeys.size ? { dedupKey: { notIn: [...activeKeys] } } : {}),
      },
      select: {
        id: true,
        type: true,
        productId: true,
        observedValue: true,
        targetValue: true,
      },
    });
    for (const issue of resolved) {
      await tx.issue.update({
        where: { id: issue.id },
        data: { status: "RESOLVED" },
      });
      const afterValue =
        issue.type === "SHELF_SHARE_GAP"
          ? (scan.shelfShare ?? null)
          : issue.productId
            ? issue.type === "ASSORTMENT_GAP"
              ? (scan.productFacings?.[issue.productId] ?? 0) > 0
                ? 1
                : 0
              : (scan.productFacings?.[issue.productId] ?? 0)
            : null;
      const verified = Boolean(scan.verificationRouteStopId);
      await tx.issueEvent.create({
        data: {
          issueId: issue.id,
          scanId: scan.id,
          routeStopId: scan.verificationRouteStopId ?? null,
          type: verified ? "VERIFIED_RESOLUTION" : "RESOLVED",
          observedValue: afterValue,
          targetValue: issue.targetValue,
          beforeValue: issue.observedValue,
          afterValue,
          message: verified
            ? `Verified resolution: ${Number(issue.observedValue ?? 0)} before / ${Number(afterValue ?? 0)} after against ${Number(issue.targetValue ?? 0)} target.`
            : "The latest completed scan no longer triggered this issue.",
        },
      });
      this.logger.info("issue_resolved", {
        issueId: issue.id,
        scanId: scan.id,
        storeId: scan.storeId,
        verified,
        beforeValue:
          issue.observedValue === null ? null : Number(issue.observedValue),
        afterValue,
      });
    }
  }

  async list(filters: IssueFilters, storeId?: string): Promise<IssueSummary[]> {
    const rows = await this.db.issue.findMany({
      where: {
        ...(storeId ? { storeId } : {}),
        ...(filters.severity ? { severity: filters.severity } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.type ? { type: filters.type } : {}),
        store: {
          ...(filters.region ? { region: filters.region } : {}),
          ...(filters.retailerId ? { retailerId: filters.retailerId } : {}),
        },
      },
      include: {
        store: { include: { retailer: true } },
        product: true,
        category: true,
      },
      orderBy: { lastSeenAt: "desc" },
    });
    const rank = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 } as const;
    return rows
      .map((row) => this.summary(row))
      .sort(
        (a, b) =>
          rank[b.severity] - rank[a.severity] ||
          b.lastSeenAt.localeCompare(a.lastSeenAt),
      );
  }

  async detail(id: string): Promise<IssueDetail> {
    const issue = await this.db.issue.findUnique({
      where: { id },
      include: {
        store: { include: { retailer: true } },
        product: true,
        category: true,
        events: { include: { scan: true }, orderBy: { createdAt: "desc" } },
      },
    });
    if (!issue) throw new NotFoundError("Issue");
    const evidence = new Map(
      issue.events
        .filter((event) => event.scan)
        .map((event) => [
          event.scan!.id,
          {
            id: event.scan!.id,
            imageUrl: event.scan!.imageUrl,
            createdAt: event.scan!.createdAt.toISOString(),
            eventType: event.type,
          },
        ]),
    );
    const opportunity = calculateOpportunityScore({
      type: issue.type,
      severity: issue.severity,
      occurrenceCount: issue.occurrenceCount,
      observedValue:
        issue.observedValue === null ? null : Number(issue.observedValue),
      targetValue:
        issue.targetValue === null ? null : Number(issue.targetValue),
      lastSeenAt: issue.lastSeenAt,
      storePriorityWeight: Number(issue.store.priorityWeight),
      productPriorityWeight: issue.product
        ? Number(issue.product.priorityWeight)
        : null,
      productName: issue.product?.name ?? issue.category?.name ?? null,
    });
    return {
      ...this.summary(issue),
      opportunity,
      events: issue.events.map((event) => ({
        id: event.id,
        scanId: event.scanId,
        routeStopId: event.routeStopId,
        type: event.type,
        message: event.message,
        observedValue:
          event.observedValue === null ? null : Number(event.observedValue),
        targetValue:
          event.targetValue === null ? null : Number(event.targetValue),
        beforeValue:
          event.beforeValue === null ? null : Number(event.beforeValue),
        afterValue: event.afterValue === null ? null : Number(event.afterValue),
        createdAt: event.createdAt.toISOString(),
      })),
      evidenceScans: [...evidence.values()],
    };
  }

  private summary(row: {
    id: string;
    storeId: string;
    type: "OUT_OF_STOCK" | "LOW_FACINGS" | "ASSORTMENT_GAP" | "SHELF_SHARE_GAP";
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    status: "OPEN" | "ASSIGNED" | "RESOLVED";
    observedValue: Prisma.Decimal | null;
    targetValue: Prisma.Decimal | null;
    firstSeenAt: Date;
    lastSeenAt: Date;
    occurrenceCount: number;
    store: { name: string; region: string; retailer: { name: string } };
    product: { name: string } | null;
    category: { name: string } | null;
  }): IssueSummary {
    return {
      id: row.id,
      storeId: row.storeId,
      storeName: row.store.name,
      retailer: row.store.retailer.name,
      region: row.store.region,
      product: row.product?.name ?? null,
      category: row.category?.name ?? null,
      type: row.type,
      severity: row.severity,
      status: row.status,
      observedValue:
        row.observedValue === null ? null : Number(row.observedValue),
      targetValue: row.targetValue === null ? null : Number(row.targetValue),
      firstSeenAt: row.firstSeenAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      occurrenceCount: row.occurrenceCount,
    };
  }
}
