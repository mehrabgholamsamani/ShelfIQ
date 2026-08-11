import type {
  AnalyticsFilters,
  DashboardDetails,
  DashboardSummary,
  IssueDetail,
  IssueFilters,
  IssueSummary,
  LookupItem,
  OpportunityNetworkSummary,
  ProductSummary,
  RouteLifecycleInput,
  RouteOptimizationInput,
  RouteOptimizationResult,
  RouteStopUpdateInput,
  ScanCreateResponse,
  ScanDetail,
  ScanStatusResponse,
  StoreDetail,
  StoreListItem,
  StoresFilters,
  TrendPoint,
  VisitDetail,
  VisitSummary,
} from "@shelfiq/shared";
import type { CreateScanInput } from "./scan.service.js";
import type { StorageProvider } from "../storage/image-storage.js";

export interface AppServices {
  analytics: {
    summary(filters: AnalyticsFilters): Promise<DashboardSummary>;
    trends(filters: AnalyticsFilters): Promise<TrendPoint[]>;
    details(filters: AnalyticsFilters): Promise<DashboardDetails>;
  };
  catalog: {
    stores(filters: StoresFilters): Promise<StoreListItem[]>;
    store(id: string): Promise<StoreDetail>;
    storeVisits(id: string, filters: AnalyticsFilters): Promise<VisitSummary[]>;
    visit(id: string): Promise<VisitDetail>;
    scan(id: string): Promise<ScanDetail>;
    products(): Promise<ProductSummary[]>;
    categories(): Promise<LookupItem[]>;
    retailers(): Promise<LookupItem[]>;
    regions(): Promise<string[]>;
  };
  scans: {
    create(input: CreateScanInput): Promise<ScanCreateResponse>;
    status(id: string): Promise<ScanStatusResponse>;
  };
  issues: {
    list(filters: IssueFilters): Promise<IssueSummary[]>;
    detail(id: string): Promise<IssueDetail>;
  };
  storage: StorageProvider;
  routes: {
    opportunitySummary(): Promise<OpportunityNetworkSummary>;
    optimize(input: RouteOptimizationInput): Promise<RouteOptimizationResult>;
    create(input: RouteOptimizationInput): Promise<RouteOptimizationResult>;
    detail(id: string): Promise<RouteOptimizationResult>;
    updateRoute(
      id: string,
      input: RouteLifecycleInput,
    ): Promise<RouteOptimizationResult>;
    updateStop(
      routeId: string,
      stopId: string,
      input: RouteStopUpdateInput,
    ): Promise<RouteOptimizationResult>;
  };
}
