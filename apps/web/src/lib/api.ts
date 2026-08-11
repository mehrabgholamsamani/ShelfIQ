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

const API_URL = import.meta.env.VITE_API_URL || "/api";
interface ApiErrorBody {
  error?: { message?: string };
}
const queryString = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
};
const request = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new Error(
      body.error?.message ?? `Request failed (${response.status})`,
    );
  }
  return response.json() as Promise<T>;
};
const jsonRequest = async <T>(
  path: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<T> => {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new Error(
      payload.error?.message ?? `Request failed (${response.status})`,
    );
  }
  return response.json() as Promise<T>;
};
const postForm = async <T>(path: string, form: FormData): Promise<T> => {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    body: form,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new Error(
      body.error?.message ?? `Request failed (${response.status})`,
    );
  }
  return response.json() as Promise<T>;
};
const filterParams = (filters: AnalyticsFilters) => ({
  dateFrom: filters.dateFrom?.toISOString(),
  dateTo: filters.dateTo?.toISOString(),
  retailerId: filters.retailerId,
  region: filters.region,
  categoryId: filters.categoryId,
});

export const api = {
  dashboardSummary: (filters: AnalyticsFilters) =>
    request<DashboardSummary>(
      `/dashboard/summary${queryString(filterParams(filters))}`,
    ),
  dashboardTrends: (filters: AnalyticsFilters) =>
    request<TrendPoint[]>(
      `/dashboard/trends${queryString(filterParams(filters))}`,
    ),
  dashboardDetails: (filters: AnalyticsFilters) =>
    request<DashboardDetails>(
      `/dashboard/details${queryString(filterParams(filters))}`,
    ),
  stores: (filters: StoresFilters) =>
    request<StoreListItem[]>(
      `/stores${queryString({ ...filterParams(filters), search: filters.search, complianceMin: filters.complianceMin, complianceMax: filters.complianceMax })}`,
    ),
  store: (id: string) => request<StoreDetail>(`/stores/${id}`),
  storeVisits: (id: string) => request<VisitSummary[]>(`/stores/${id}/visits`),
  visit: (id: string) => request<VisitDetail>(`/visits/${id}`),
  scan: (id: string) => request<ScanDetail>(`/scans/${id}`),
  scanStatus: (id: string) =>
    request<ScanStatusResponse>(`/scans/${id}/status`),
  createScan: (input: {
    storeId: string;
    categoryId: string;
    image: File;
    routeStopId?: string;
  }) => {
    const form = new FormData();
    form.set("storeId", input.storeId);
    form.set("categoryId", input.categoryId);
    if (input.routeStopId) form.set("routeStopId", input.routeStopId);
    form.set("image", input.image);
    return postForm<ScanCreateResponse>("/scans", form);
  },
  issues: (filters: IssueFilters) =>
    request<IssueSummary[]>(
      `/issues${queryString({ severity: filters.severity, status: filters.status, type: filters.type, region: filters.region, retailerId: filters.retailerId })}`,
    ),
  issue: (id: string) => request<IssueDetail>(`/issues/${id}`),
  products: () => request<ProductSummary[]>("/products"),
  categories: () => request<LookupItem[]>("/categories"),
  retailers: () => request<LookupItem[]>("/retailers"),
  regions: () => request<string[]>("/regions"),
  opportunitySummary: () =>
    request<OpportunityNetworkSummary>("/routes/opportunities/summary"),
  optimizeRoute: (input: RouteOptimizationInput) =>
    jsonRequest<RouteOptimizationResult>("/routes/optimize", "POST", input),
  createRoute: (input: RouteOptimizationInput) =>
    jsonRequest<RouteOptimizationResult>("/routes", "POST", input),
  route: (id: string) => request<RouteOptimizationResult>(`/routes/${id}`),
  updateRoute: (id: string, input: RouteLifecycleInput) =>
    jsonRequest<RouteOptimizationResult>(`/routes/${id}`, "PATCH", input),
  updateRouteStop: (
    routeId: string,
    stopId: string,
    input: RouteStopUpdateInput,
  ) =>
    jsonRequest<RouteOptimizationResult>(
      `/routes/${routeId}/stops/${stopId}`,
      "PATCH",
      input,
    ),
};

export const assetUrl = (value: string): string => {
  if (/^https?:\/\//.test(value)) return value;
  if (value.startsWith("/uploads/") && API_URL !== "/api")
    return `${API_URL.replace(/\/api\/?$/, "")}${value}`;
  return value;
};
