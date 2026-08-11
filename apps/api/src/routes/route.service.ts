import type {
  IssueSeverity,
  IssueStatus,
  IssueType,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import {
  roundMetric,
  type IssueSummary,
  type OpportunityNetworkSummary,
  type OpportunityScore,
  type RouteIssueOpportunity,
  type RouteLifecycleInput,
  type RouteOptimizationInput,
  type RouteOptimizationResult,
  type RouteStopUpdateInput,
  type SmartRouteStop,
} from "@shelfiq/shared";
import { HttpError, NotFoundError } from "../errors.js";
import {
  structuredLogger,
  type StructuredLogger,
} from "../lib/structured-logger.js";
import {
  aggregateStoreOpportunity,
  calculateOpportunityScore,
} from "./opportunity-score.js";
import { optimizeCandidateRoute } from "./route-optimizer.js";
import type { RoutingProvider } from "./routing-provider.js";

type IssueRow = Prisma.IssueGetPayload<{
  include: {
    store: { include: { retailer: true } };
    product: true;
    category: true;
  };
}>;
interface ScoredStore {
  store: IssueRow["store"];
  score: number;
  reasons: string[];
  issues: RouteIssueOpportunity[];
}

export class RouteService {
  constructor(
    private readonly db: PrismaClient,
    private readonly routing: RoutingProvider,
    private readonly logger: StructuredLogger = structuredLogger,
  ) {}

  async opportunitySummary(
    now = new Date(),
  ): Promise<OpportunityNetworkSummary> {
    const [monitoredStores, issues] = await Promise.all([
      this.db.store.count(),
      this.loadScoredStores({}, now),
    ]);
    return {
      monitoredStores,
      openIssues: issues.reduce((sum, store) => sum + store.issues.length, 0),
      highPriorityStores: issues.filter((store) => store.score >= 75).length,
      generatedAt: now.toISOString(),
    };
  }

  async optimize(
    input: RouteOptimizationInput,
    now = new Date(),
  ): Promise<RouteOptimizationResult> {
    const stores = (await this.loadScoredStores(input, now)).filter(
      (store) => store.score >= (input.minimumOpportunityScore ?? 0),
    );
    const start = {
      latitude: input.startingLatitude,
      longitude: input.startingLongitude,
    };
    const ordered = optimizeCandidateRoute(
      start,
      stores.map(({ store, score }) => ({
        storeId: store.id,
        latitude: Number(store.latitude),
        longitude: Number(store.longitude),
        opportunityScore: score,
      })),
      input.availableMinutes,
      input.maxStores,
      this.routing,
    );
    const byId = new Map(stores.map((store) => [store.store.id, store]));
    const stops: SmartRouteStop[] = ordered.map((stop, index) => {
      const scored = byId.get(stop.storeId)!;
      const efficient =
        stop.travelMinutes <= 20
          ? `Efficient ${stop.travelMinutes}-minute leg from the previous stop`
          : `Selected for strong opportunity relative to ${stop.travelMinutes} minutes of travel`;
      return {
        id: null,
        order: index + 1,
        storeId: scored.store.id,
        storeName: scored.store.name,
        retailer: scored.store.retailer.name,
        address: scored.store.address,
        city: scored.store.city,
        region: scored.store.region,
        latitude: Number(scored.store.latitude),
        longitude: Number(scored.store.longitude),
        opportunityScore: scored.score,
        status: "PENDING",
        distanceFromPreviousKm: stop.distanceFromPreviousKm,
        travelMinutes: stop.travelMinutes,
        serviceMinutes: stop.serviceMinutes,
        selectionReasons: [...scored.reasons, efficient].slice(0, 6),
        issues: scored.issues,
        arrivedAt: null,
        completedAt: null,
        verificationScanId: null,
      };
    });
    const result: RouteOptimizationResult = {
      routeId: null,
      status: "PLANNED",
      startingPoint: {
        latitude: input.startingLatitude,
        longitude: input.startingLongitude,
        label: input.startingLabel,
      },
      availableMinutes: input.availableMinutes,
      maxStores: input.maxStores,
      region: input.region ?? null,
      minimumOpportunityScore: input.minimumOpportunityScore ?? null,
      candidateStoreCount: stores.length,
      totalDistanceKm: roundMetric(
        stops.reduce((sum, stop) => sum + stop.distanceFromPreviousKm, 0),
      ),
      estimatedDurationMinutes: stops.reduce(
        (sum, stop) => sum + stop.travelMinutes + stop.serviceMinutes,
        0,
      ),
      opportunityAddressed: roundMetric(
        stops.reduce((sum, stop) => sum + stop.opportunityScore, 0),
      ),
      createdAt: null,
      startedAt: null,
      completedAt: null,
      stops,
    };
    this.logger.info("route_generated", {
      persisted: false,
      candidateStores: stores.length,
      selectedStores: stops.length,
      totalDistanceKm: result.totalDistanceKm,
    });
    return result;
  }

  async create(
    input: RouteOptimizationInput,
  ): Promise<RouteOptimizationResult> {
    const plan = await this.optimize(input);
    if (!plan.stops.length)
      throw new HttpError(
        422,
        "NO_ROUTE_OPPORTUNITIES",
        "No stores fit the selected opportunity and time constraints.",
      );
    const routeId = await this.db.$transaction(async (tx) => {
      const route = await tx.fieldRoute.create({
        data: {
          startingLatitude: input.startingLatitude,
          startingLongitude: input.startingLongitude,
          startingLabel: input.startingLabel,
          availableMinutes: input.availableMinutes,
          maxStores: input.maxStores,
          ...(input.region ? { region: input.region } : {}),
          ...(input.minimumOpportunityScore !== undefined
            ? { minimumOpportunityScore: input.minimumOpportunityScore }
            : {}),
          totalDistanceKm: plan.totalDistanceKm,
          estimatedDurationMinutes: plan.estimatedDurationMinutes,
          opportunityAddressed: plan.opportunityAddressed,
        },
      });
      for (const stop of plan.stops) {
        const routeStop = await tx.routeStop.create({
          data: {
            routeId: route.id,
            storeId: stop.storeId,
            stopOrder: stop.order,
            opportunityScore: stop.opportunityScore,
            distanceFromPreviousKm: stop.distanceFromPreviousKm,
            travelMinutes: stop.travelMinutes,
            serviceMinutes: stop.serviceMinutes,
            scoreSnapshot: {
              strategy: "highest + 20% second + 10% third",
              score: stop.opportunityScore,
            },
            selectionReasons: stop.selectionReasons,
            issues: {
              create: stop.issues.map((issue) => ({
                issueId: issue.id,
                issueScore: issue.opportunity.score,
                scoreComponents: issue.opportunity.components,
                reasons: issue.opportunity.reasons,
              })),
            },
          },
        });
        for (const issue of stop.issues) {
          await tx.issue.update({
            where: { id: issue.id },
            data: { status: "ASSIGNED" },
          });
          await tx.issueEvent.create({
            data: {
              issueId: issue.id,
              routeStopId: routeStop.id,
              type: "ADDED_TO_ROUTE",
              dedupKey: `${issue.id}:route:${route.id}`,
              message: `Added to Smart Route stop ${stop.order}.`,
            },
          });
        }
      }
      return route.id;
    });
    this.logger.info("route_generated", {
      persisted: true,
      routeId,
      selectedStores: plan.stops.length,
      totalDistanceKm: plan.totalDistanceKm,
    });
    return this.detail(routeId);
  }

  async detail(id: string): Promise<RouteOptimizationResult> {
    const route = await this.db.fieldRoute.findUnique({
      where: { id },
      include: {
        stops: {
          include: {
            store: { include: { retailer: true } },
            issues: {
              include: {
                issue: {
                  include: {
                    store: { include: { retailer: true } },
                    product: true,
                    category: true,
                  },
                },
              },
            },
          },
          orderBy: { stopOrder: "asc" },
        },
      },
    });
    if (!route) throw new NotFoundError("Route");
    return {
      routeId: route.id,
      status: route.status,
      startingPoint: {
        latitude: Number(route.startingLatitude),
        longitude: Number(route.startingLongitude),
        label: route.startingLabel,
      },
      availableMinutes: route.availableMinutes,
      maxStores: route.maxStores,
      region: route.region,
      minimumOpportunityScore:
        route.minimumOpportunityScore === null
          ? null
          : Number(route.minimumOpportunityScore),
      candidateStoreCount: route.stops.length,
      totalDistanceKm: Number(route.totalDistanceKm),
      estimatedDurationMinutes: route.estimatedDurationMinutes,
      opportunityAddressed: Number(route.opportunityAddressed),
      createdAt: route.createdAt.toISOString(),
      startedAt: route.startedAt?.toISOString() ?? null,
      completedAt: route.completedAt?.toISOString() ?? null,
      stops: route.stops.map((stop) => ({
        id: stop.id,
        order: stop.stopOrder,
        storeId: stop.storeId,
        storeName: stop.store.name,
        retailer: stop.store.retailer.name,
        address: stop.store.address,
        city: stop.store.city,
        region: stop.store.region,
        latitude: Number(stop.store.latitude),
        longitude: Number(stop.store.longitude),
        opportunityScore: Number(stop.opportunityScore),
        status: stop.status,
        distanceFromPreviousKm: Number(stop.distanceFromPreviousKm),
        travelMinutes: stop.travelMinutes,
        serviceMinutes: stop.serviceMinutes,
        selectionReasons: stringArray(stop.selectionReasons),
        issues: stop.issues.map(
          ({ issue, issueScore, scoreComponents, reasons }) => ({
            ...this.issueSummary(issue),
            opportunity: {
              score: Number(issueScore),
              label: priorityLabel(Number(issueScore)),
              components: opportunityComponents(scoreComponents),
              reasons: stringArray(reasons),
            },
          }),
        ),
        arrivedAt: stop.arrivedAt?.toISOString() ?? null,
        completedAt: stop.completedAt?.toISOString() ?? null,
        verificationScanId: stop.verificationScanId,
      })),
    };
  }

  async updateRoute(
    id: string,
    input: RouteLifecycleInput,
  ): Promise<RouteOptimizationResult> {
    const route = await this.db.fieldRoute.findUnique({
      where: { id },
      include: { stops: true },
    });
    if (!route) throw new NotFoundError("Route");
    if (input.action === "START") {
      if (route.status !== "PLANNED")
        throw new HttpError(
          409,
          "INVALID_ROUTE_STATE",
          "Only a planned route can be started.",
        );
      await this.db.fieldRoute.update({
        where: { id },
        data: { status: "ACTIVE", startedAt: new Date() },
      });
      this.logger.info("route_started", {
        routeId: id,
        stopCount: route.stops.length,
      });
    } else if (input.action === "CANCEL") {
      if (!["PLANNED", "ACTIVE"].includes(route.status))
        throw new HttpError(
          409,
          "INVALID_ROUTE_STATE",
          "This route can no longer be cancelled.",
        );
      await this.db.fieldRoute.update({
        where: { id },
        data: { status: "CANCELLED", completedAt: new Date() },
      });
    } else {
      if (
        route.status !== "ACTIVE" ||
        route.stops.some(
          (stop) => !["COMPLETED", "SKIPPED"].includes(stop.status),
        )
      )
        throw new HttpError(
          409,
          "ROUTE_NOT_FINISHED",
          "Complete or skip every stop before completing the route.",
        );
      await this.db.fieldRoute.update({
        where: { id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }
    return this.detail(id);
  }

  async updateStop(
    routeId: string,
    stopId: string,
    input: RouteStopUpdateInput,
  ): Promise<RouteOptimizationResult> {
    const stop = await this.db.routeStop.findFirst({
      where: { id: stopId, routeId },
      include: { route: true, issues: true },
    });
    if (!stop) throw new NotFoundError("Route stop");
    if (stop.route.status !== "ACTIVE")
      throw new HttpError(
        409,
        "ROUTE_NOT_ACTIVE",
        "Start the route before updating stops.",
      );
    if (input.status === "ARRIVED") {
      if (stop.status !== "PENDING")
        throw new HttpError(
          409,
          "INVALID_STOP_STATE",
          "Only a pending stop can be marked arrived.",
        );
      await this.db.$transaction(async (tx) => {
        await tx.routeStop.update({
          where: { id: stop.id },
          data: { status: "ARRIVED", arrivedAt: new Date() },
        });
        for (const item of stop.issues)
          await tx.issueEvent.create({
            data: {
              issueId: item.issueId,
              routeStopId: stop.id,
              type: "FIELD_REP_ARRIVED",
              dedupKey: `${item.issueId}:arrived:${stop.id}`,
              message: "Field representative arrived at the Smart Route stop.",
            },
          });
      });
      this.logger.info("route_stop_arrived", {
        routeId,
        stopId,
        storeId: stop.storeId,
      });
    } else if (input.status === "SKIPPED") {
      if (!["PENDING", "ARRIVED"].includes(stop.status))
        throw new HttpError(
          409,
          "INVALID_STOP_STATE",
          "This stop can no longer be skipped.",
        );
      await this.db.routeStop.update({
        where: { id: stop.id },
        data: { status: "SKIPPED", completedAt: new Date() },
      });
    } else {
      const scanId = input.verificationScanId ?? stop.verificationScanId;
      if (!scanId)
        throw new HttpError(
          409,
          "VERIFICATION_REQUIRED",
          "Complete a verification shelf scan before completing this stop.",
        );
      const scan = await this.db.shelfImage.findUnique({
        where: { id: scanId },
        include: { visit: true },
      });
      if (
        !scan ||
        stop.verificationScanId !== scan.id ||
        scan.visit.storeId !== stop.storeId ||
        scan.processingStatus !== "COMPLETED"
      )
        throw new HttpError(
          409,
          "VERIFICATION_NOT_COMPLETE",
          "The scan attached to this route stop must be completed for this store.",
        );
      await this.db.routeStop.update({
        where: { id: stop.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          verificationScanId: scan.id,
        },
      });
      this.logger.info("route_stop_completed", {
        routeId,
        stopId,
        storeId: stop.storeId,
        verificationScanId: scan.id,
      });
    }
    return this.detail(routeId);
  }

  private async loadScoredStores(
    filters: { region?: string | undefined },
    now: Date,
  ): Promise<ScoredStore[]> {
    const where: Prisma.IssueWhereInput = {
      status: { in: ["OPEN", "ASSIGNED"] },
      ...(filters.region ? { store: { region: filters.region } } : {}),
    };
    const rows: IssueRow[] = await this.db.issue.findMany({
      where,
      include: {
        store: { include: { retailer: true } },
        product: true,
        category: true,
      },
    });
    const grouped = new Map<
      string,
      { store: IssueRow["store"]; issues: RouteIssueOpportunity[] }
    >();
    for (const issue of rows) {
      const opportunity = calculateOpportunityScore(
        {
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
        },
        now,
      );
      const group = grouped.get(issue.storeId) ?? {
        store: issue.store,
        issues: [] as RouteIssueOpportunity[],
      };
      group.issues.push({ ...this.issueSummary(issue), opportunity });
      grouped.set(issue.storeId, group);
    }
    return [...grouped.values()]
      .map((group) => ({
        ...group,
        ...aggregateStoreOpportunity(
          group.issues.map((issue) => issue.opportunity),
        ),
      }))
      .sort((left, right) => right.score - left.score);
  }

  private issueSummary(row: {
    id: string;
    storeId: string;
    type: IssueType;
    severity: IssueSeverity;
    status: IssueStatus;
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

const stringArray = (value: Prisma.JsonValue): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
const opportunityComponents = (
  value: Prisma.JsonValue,
): OpportunityScore["components"] => {
  const row =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const number = (key: string) => (typeof row[key] === "number" ? row[key] : 0);
  return {
    severity: number("severity"),
    persistence: number("persistence"),
    gap: number("gap"),
    storePriority: number("storePriority"),
    productPriority: number("productPriority"),
    recency: number("recency"),
  };
};
const priorityLabel = (score: number): OpportunityScore["label"] =>
  score >= 75
    ? "High Priority"
    : score >= 45
      ? "Medium Priority"
      : "Low Priority";
