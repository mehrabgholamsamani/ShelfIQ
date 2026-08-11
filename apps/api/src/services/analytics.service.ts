import { Prisma, type PrismaClient } from "@prisma/client";
import {
  calculateMetrics,
  complianceState,
  roundMetric,
  type AnalyticsFilters,
  type CategoryPerformance,
  type DashboardDetails,
  type DashboardSummary,
  type StoreListItem,
  type TrendPoint,
  type VisitSummary,
} from "@shelfiq/shared";

interface StoreAggregateRow {
  id: string;
  name: string;
  retailer: string;
  retailer_id: string;
  city: string;
  region: string;
  latitude: Prisma.Decimal;
  longitude: Prisma.Decimal;
  visited_at: Date | null;
  required_expected: bigint;
  required_detected: bigint;
  observed_facings: bigint;
  target_facings: bigint;
  own_facings: bigint;
  total_facings: bigint;
}
interface TrendRow {
  period: Date;
  required_expected: bigint;
  required_detected: bigint;
  observed_facings: bigint;
  target_facings: bigint;
  own_facings: bigint;
  total_facings: bigint;
}

const filterSql = (filters: AnalyticsFilters) => Prisma.sql`
  AND (${filters.dateFrom ?? null}::timestamp IS NULL OR v.visited_at >= ${filters.dateFrom ?? null})
  AND (${filters.dateTo ?? null}::timestamp IS NULL OR v.visited_at <= ${filters.dateTo ?? null})
  AND (${filters.retailerId ?? null}::text IS NULL OR s.retailer_id = ${filters.retailerId ?? null})
  AND (${filters.region ?? null}::text IS NULL OR s.region = ${filters.region ?? null})`;

export class AnalyticsService {
  constructor(private readonly db: PrismaClient) {}

  async storeCompliance(filters: AnalyticsFilters): Promise<StoreListItem[]> {
    const rows = await this.db.$queryRaw<StoreAggregateRow[]>(Prisma.sql`
      WITH latest_visits AS (
        SELECT DISTINCT ON (v.store_id) v.id, v.store_id, v.visited_at
        FROM visits v JOIN stores s ON s.id = v.store_id
        WHERE v.status = 'COMPLETED' ${filterSql(filters)}
        ORDER BY v.store_id, v.visited_at DESC
      ), observations AS (
        SELECT lv.store_id, d.product_id, SUM(d.facing_count)::bigint AS facings
        FROM latest_visits lv JOIN shelf_images si ON si.visit_id = lv.id
        JOIN detections d ON d.shelf_image_id = si.id
        JOIN products p ON p.id = d.product_id
        WHERE (${filters.categoryId ?? null}::text IS NULL OR p.category_id = ${filters.categoryId ?? null})
        GROUP BY lv.store_id, d.product_id
      )
      SELECT s.id, s.name, r.name AS retailer, r.id AS retailer_id, s.city, s.region,
        s.latitude, s.longitude, lv.visited_at,
        COUNT(t.product_id) FILTER (WHERE t.required)::bigint AS required_expected,
        COUNT(o.product_id) FILTER (WHERE t.required AND o.facings > 0)::bigint AS required_detected,
        COALESCE(SUM(LEAST(COALESCE(o.facings, 0), t.target_facings)), 0)::bigint AS observed_facings,
        COALESCE(SUM(t.target_facings), 0)::bigint AS target_facings,
        COALESCE((SELECT SUM(o2.facings) FROM observations o2 JOIN products p2 ON p2.id=o2.product_id JOIN brands b2 ON b2.id=p2.brand_id WHERE o2.store_id=s.id AND b2.is_owned), 0)::bigint AS own_facings,
        COALESCE((SELECT SUM(o3.facings) FROM observations o3 WHERE o3.store_id=s.id), 0)::bigint AS total_facings
      FROM stores s JOIN retailers r ON r.id=s.retailer_id
      LEFT JOIN latest_visits lv ON lv.store_id=s.id
      LEFT JOIN store_product_targets t ON t.store_id=s.id
      LEFT JOIN products tp ON tp.id=t.product_id
      LEFT JOIN observations o ON o.store_id=s.id AND o.product_id=t.product_id
      WHERE (${filters.retailerId ?? null}::text IS NULL OR s.retailer_id=${filters.retailerId ?? null})
        AND (${filters.region ?? null}::text IS NULL OR s.region=${filters.region ?? null})
        AND (${filters.categoryId ?? null}::text IS NULL OR tp.category_id=${filters.categoryId ?? null})
      GROUP BY s.id, r.id, lv.visited_at ORDER BY s.name`);
    return rows.map((row) => {
      const metrics = calculateMetrics(
        Number(row.required_detected),
        Number(row.required_expected),
        Number(row.observed_facings),
        Number(row.target_facings),
        Number(row.own_facings),
        Number(row.total_facings),
      );
      return {
        id: row.id,
        name: row.name,
        retailer: row.retailer,
        retailerId: row.retailer_id,
        city: row.city,
        region: row.region,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        compliance: metrics.storeCompliance,
        availability: metrics.availability,
        shelfShare: metrics.shelfShare,
        openGaps:
          Math.max(
            0,
            Number(row.required_expected) - Number(row.required_detected),
          ) +
          Math.max(
            0,
            Number(row.target_facings) - Number(row.observed_facings),
          ),
        state: complianceState(metrics.storeCompliance),
        lastVisitAt: row.visited_at?.toISOString() ?? null,
      };
    });
  }

  async trends(filters: AnalyticsFilters): Promise<TrendPoint[]> {
    const rows = await this.db.$queryRaw<TrendRow[]>(Prisma.sql`
      WITH weekly_visits AS (
        SELECT DISTINCT ON (date_trunc('week', v.visited_at), v.store_id)
          v.id, v.store_id, date_trunc('week', v.visited_at) AS period
        FROM visits v JOIN stores s ON s.id=v.store_id
        WHERE v.status='COMPLETED' ${filterSql(filters)}
        ORDER BY date_trunc('week', v.visited_at), v.store_id, v.visited_at DESC
      ), obs AS (
        SELECT w.period, w.store_id, d.product_id, SUM(d.facing_count)::bigint facings
        FROM weekly_visits w JOIN shelf_images si ON si.visit_id=w.id JOIN detections d ON d.shelf_image_id=si.id
        JOIN products p ON p.id=d.product_id
        WHERE (${filters.categoryId ?? null}::text IS NULL OR p.category_id=${filters.categoryId ?? null})
        GROUP BY w.period, w.store_id, d.product_id
      )
      SELECT w.period,
        COUNT(t.product_id) FILTER (WHERE t.required)::bigint required_expected,
        COUNT(o.product_id) FILTER (WHERE t.required AND o.facings>0)::bigint required_detected,
        COALESCE(SUM(LEAST(COALESCE(o.facings,0),t.target_facings)),0)::bigint observed_facings,
        COALESCE(SUM(t.target_facings),0)::bigint target_facings,
        COALESCE((SELECT SUM(o2.facings) FROM obs o2 JOIN products p2 ON p2.id=o2.product_id JOIN brands b2 ON b2.id=p2.brand_id WHERE o2.period=w.period AND b2.is_owned),0)::bigint own_facings,
        COALESCE((SELECT SUM(o3.facings) FROM obs o3 WHERE o3.period=w.period),0)::bigint total_facings
      FROM weekly_visits w JOIN store_product_targets t ON t.store_id=w.store_id
      JOIN products tp ON tp.id=t.product_id LEFT JOIN obs o ON o.period=w.period AND o.store_id=w.store_id AND o.product_id=t.product_id
      WHERE (${filters.categoryId ?? null}::text IS NULL OR tp.category_id=${filters.categoryId ?? null})
      GROUP BY w.period ORDER BY w.period`);
    return rows.map((row) => {
      const metric = calculateMetrics(
        Number(row.required_detected),
        Number(row.required_expected),
        Number(row.observed_facings),
        Number(row.target_facings),
        Number(row.own_facings),
        Number(row.total_facings),
      );
      return {
        period: row.period.toISOString(),
        compliance: metric.storeCompliance,
        availability: metric.availability,
        shelfShare: metric.shelfShare,
      };
    });
  }

  async summary(filters: AnalyticsFilters): Promise<DashboardSummary> {
    const current = await this.storeCompliance(filters);
    const trends = await this.trends(filters);
    const average = (key: "compliance" | "availability" | "shelfShare") =>
      current.length
        ? roundMetric(
            current.reduce((sum, row) => sum + row[key], 0) / current.length,
          )
        : 0;
    const change = (key: "compliance" | "availability" | "shelfShare") =>
      trends.length > 1
        ? roundMetric(trends.at(-1)![key] - trends.at(-2)![key])
        : null;
    const visitCount = await this.db.visit.count({
      where: this.visitWhere(filters),
    });
    const gaps = current.reduce((sum, row) => sum + row.openGaps, 0);
    return {
      storeCompliance: {
        value: average("compliance"),
        change: change("compliance"),
      },
      availability: {
        value: average("availability"),
        change: change("availability"),
      },
      shelfShare: {
        value: average("shelfShare"),
        change: change("shelfShare"),
      },
      executionGaps: { value: gaps, change: null },
      storeCount: current.length,
      visitCount,
    };
  }

  async details(filters: AnalyticsFilters): Promise<DashboardDetails> {
    const stores = await this.storeCompliance(filters);
    const visits = await this.recentVisits(filters, 8);
    const categories = await this.db.category.findMany({
      orderBy: { name: "asc" },
    });
    const categoryResults: CategoryPerformance[] = [];
    for (const category of categories) {
      const result = await this.storeCompliance({
        ...filters,
        categoryId: category.id,
      });
      const avg = (key: "availability" | "shelfShare") =>
        result.length
          ? roundMetric(
              result.reduce((sum, row) => sum + row[key], 0) / result.length,
            )
          : 0;
      categoryResults.push({
        id: category.id,
        name: category.name,
        availability: avg("availability"),
        facingCompliance: result.length
          ? roundMetric(
              result.reduce((sum, row) => sum + row.compliance, 0) /
                result.length,
            )
          : 0,
        shelfShare: avg("shelfShare"),
      });
    }
    return {
      worstStores: [...stores]
        .sort((a, b) => a.compliance - b.compliance)
        .slice(0, 7),
      categories: categoryResults,
      recentVisits: visits,
    };
  }

  async recentVisits(
    filters: AnalyticsFilters,
    take = 20,
    storeId?: string,
  ): Promise<VisitSummary[]> {
    const visits = await this.db.visit.findMany({
      where: { ...this.visitWhere(filters), ...(storeId ? { storeId } : {}) },
      include: { store: true, shelfImages: { include: { detections: true } } },
      orderBy: { visitedAt: "desc" },
      take,
    });
    return visits.map((visit) => ({
      id: visit.id,
      storeId: visit.storeId,
      storeName: visit.store.name,
      visitedAt: visit.visitedAt.toISOString(),
      status: visit.status,
      imageCount: visit.shelfImages.length,
      compliance: visit.shelfImages.length
        ? roundMetric(
            Math.min(
              100,
              visit.shelfImages
                .flatMap((image) => image.detections)
                .reduce((sum, detection) => sum + detection.facingCount, 0) * 4,
            ),
          )
        : 0,
    }));
  }

  private visitWhere(filters: AnalyticsFilters): Prisma.VisitWhereInput {
    return {
      status: "COMPLETED",
      visitedAt: {
        ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
        ...(filters.dateTo ? { lte: filters.dateTo } : {}),
      },
      store: {
        ...(filters.retailerId ? { retailerId: filters.retailerId } : {}),
        ...(filters.region ? { region: filters.region } : {}),
      },
    };
  }
}
