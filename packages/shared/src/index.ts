import { z } from "zod";

export const visitStatusSchema = z.enum([
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);
export const processingStatusSchema = z.enum([
  "PENDING",
  "UPLOADED",
  "QUEUED",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
]);
export const progressStepSchema = z.enum([
  "UPLOADING",
  "QUEUED",
  "ANALYZING",
  "MATCHING",
  "CALCULATING",
  "COMPLETE",
  "FAILED",
]);
export const matchStatusSchema = z.enum([
  "MATCHED",
  "LOW_CONFIDENCE",
  "UNMATCHED",
]);
export const issueTypeSchema = z.enum([
  "OUT_OF_STOCK",
  "LOW_FACINGS",
  "ASSORTMENT_GAP",
  "SHELF_SHARE_GAP",
]);
export const issueSeveritySchema = z.enum([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);
export const issueStatusSchema = z.enum(["OPEN", "ASSIGNED", "RESOLVED"]);
export const routeStatusSchema = z.enum([
  "PLANNED",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
]);
export const routeStopStatusSchema = z.enum([
  "PENDING",
  "ARRIVED",
  "COMPLETED",
  "SKIPPED",
]);
export const complianceStateSchema = z.enum(["GOOD", "WARNING", "CRITICAL"]);
export type ComplianceState = z.infer<typeof complianceStateSchema>;

const analyticsFilterObjectSchema = z.object({
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  retailerId: z.string().cuid().optional(),
  region: z.string().trim().min(1).max(80).optional(),
  categoryId: z.string().cuid().optional(),
});
export const analyticsFilterSchema = analyticsFilterObjectSchema.refine(
  (value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo,
  {
    message: "dateFrom must be before or equal to dateTo",
    path: ["dateFrom"],
  },
);

export const storesFilterSchema = analyticsFilterObjectSchema
  .extend({
    search: z.string().trim().max(100).optional(),
    complianceMin: z.coerce.number().min(0).max(100).optional(),
    complianceMax: z.coerce.number().min(0).max(100).optional(),
  })
  .refine(
    (value) =>
      value.complianceMin === undefined ||
      value.complianceMax === undefined ||
      value.complianceMin <= value.complianceMax,
    {
      message: "complianceMin must not exceed complianceMax",
      path: ["complianceMin"],
    },
  );

export type AnalyticsFilters = z.infer<typeof analyticsFilterSchema>;
export type StoresFilters = z.infer<typeof storesFilterSchema>;

export interface MetricValue {
  value: number;
  change: number | null;
}
export interface DashboardSummary {
  storeCompliance: MetricValue;
  availability: MetricValue;
  shelfShare: MetricValue;
  executionGaps: MetricValue;
  storeCount: number;
  visitCount: number;
}
export interface TrendPoint {
  period: string;
  compliance: number;
  availability: number;
  shelfShare: number;
}
export interface StoreListItem {
  id: string;
  name: string;
  retailer: string;
  retailerId: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  compliance: number;
  availability: number;
  shelfShare: number;
  openGaps: number;
  state: ComplianceState;
  lastVisitAt: string | null;
}
export interface CategoryPerformance {
  id: string;
  name: string;
  availability: number;
  facingCompliance: number;
  shelfShare: number;
}
export interface VisitSummary {
  id: string;
  storeId: string;
  storeName: string;
  visitedAt: string;
  status: z.infer<typeof visitStatusSchema>;
  imageCount: number;
  compliance: number;
}
export interface DashboardDetails {
  worstStores: StoreListItem[];
  categories: CategoryPerformance[];
  recentVisits: VisitSummary[];
}
export interface ProductSummary {
  id: string;
  name: string;
  sku: string;
  brand: string;
  brandId: string;
  category: string;
  categoryId: string;
  sizeMl: number;
}
export interface LookupItem {
  id: string;
  name: string;
}
export interface ProductCompliance {
  productId: string;
  product: string;
  brand: string;
  observedFacings: number;
  targetFacings: number;
  available: boolean;
  status: ComplianceState;
}
export interface StoreDetail extends StoreListItem {
  address: string;
  productCompliance: ProductCompliance[];
  trends: TrendPoint[];
  visits: VisitSummary[];
  openIssues: IssueSummary[];
}
export interface DetectionDetail {
  id: string;
  product: string;
  brand: string;
  confidence: number;
  facings: number;
  targetFacings: number;
  status: ComplianceState;
  matchStatus: z.infer<typeof matchStatusSchema>;
  candidateSku: string | null;
  bbox: { x: number; y: number; width: number; height: number };
}
export interface ScanMetrics {
  availability: number;
  assortmentCompliance: number;
  facingCompliance: number;
  shelfShare: number;
}
export interface ScanDetail {
  id: string;
  visitId: string;
  storeId: string;
  storeName: string;
  visitedAt: string;
  imageUrl: string;
  processingStatus: z.infer<typeof processingStatusSchema>;
  processedAt: string | null;
  detections: DetectionDetail[];
  metrics: ScanMetrics | null;
  warnings: string[];
}
export interface VisitDetail extends VisitSummary {
  notes: string | null;
  scans: Array<{
    id: string;
    imageUrl: string;
    processingStatus: z.infer<typeof processingStatusSchema>;
    detectionCount: number;
  }>;
}

export const roundMetric = (value: number): number =>
  Math.round(value * 10) / 10;
export const complianceState = (score: number): ComplianceState =>
  score >= 85 ? "GOOD" : score >= 65 ? "WARNING" : "CRITICAL";
export function calculateMetrics(
  requiredDetected: number,
  requiredExpected: number,
  observedFacings: number,
  targetFacings: number,
  ownFacings: number,
  totalFacings: number,
) {
  const percent = (part: number, total: number) =>
    total > 0 ? roundMetric((part / total) * 100) : 0;
  const availability = percent(requiredDetected, requiredExpected);
  const facingCompliance = percent(
    Math.min(observedFacings, targetFacings),
    targetFacings,
  );
  const shelfShare = percent(ownFacings, totalFacings);
  const storeCompliance = roundMetric(
    availability * 0.5 + facingCompliance * 0.3 + shelfShare * 0.2,
  );
  return {
    availability,
    assortmentCompliance: availability,
    facingCompliance,
    shelfShare,
    storeCompliance,
  };
}

export const modelDetectionSchema = z
  .object({
    candidateSku: z.string().trim().max(100).nullable(),
    candidateProductName: z.string().trim().max(200).nullable(),
    confidence: z.number().finite().min(0).max(1),
    boundingBox: z.object({
      x: z.number().finite().min(0).max(1),
      y: z.number().finite().min(0).max(1),
      width: z.number().finite().positive().max(1),
      height: z.number().finite().positive().max(1),
    }),
    estimatedFacings: z.number().int().min(1).max(100),
  })
  .strict()
  .refine(
    (value) => Boolean(value.candidateSku || value.candidateProductName),
    { message: "A SKU or product name is required" },
  );
export const shelfAnalysisResultSchema = z
  .object({
    detections: z.array(modelDetectionSchema).max(100),
    warnings: z.array(z.string().trim().max(300)).max(20),
  })
  .strict();
export type ModelDetection = z.infer<typeof modelDetectionSchema>;
export type ShelfAnalysisResult = z.infer<typeof shelfAnalysisResultSchema>;
export interface ShelfCatalogItem {
  id: string;
  sku: string;
  name: string;
  brand: string;
  aliases: string[];
  targetFacings?: number | undefined;
}
export interface ShelfAnalysisInput {
  image: Uint8Array;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  catalog: ShelfCatalogItem[];
  mode?: "OBSERVATION" | "VERIFICATION";
}

export interface ScanCreateResponse {
  scanId: string;
  status: "QUEUED";
}
export interface ScanStatusResponse {
  scanId: string;
  status: z.infer<typeof processingStatusSchema>;
  progressStep: z.infer<typeof progressStepSchema>;
  createdAt: string;
  processedAt: string | null;
  error: string | null;
}
export interface IssueSummary {
  id: string;
  storeId: string;
  storeName: string;
  retailer: string;
  region: string;
  product: string | null;
  category: string | null;
  type: z.infer<typeof issueTypeSchema>;
  severity: z.infer<typeof issueSeveritySchema>;
  status: z.infer<typeof issueStatusSchema>;
  observedValue: number | null;
  targetValue: number | null;
  firstSeenAt: string;
  lastSeenAt: string;
  occurrenceCount: number;
}
export type OpportunityComponents = {
  severity: number;
  persistence: number;
  gap: number;
  storePriority: number;
  productPriority: number;
  recency: number;
};
export interface OpportunityScore {
  score: number;
  label: "Low Priority" | "Medium Priority" | "High Priority";
  components: OpportunityComponents;
  reasons: string[];
}
export interface IssueEventDetail {
  id: string;
  scanId: string | null;
  routeStopId: string | null;
  type:
    | "DETECTED"
    | "STATUS_CHANGED"
    | "RESOLVED"
    | "ADDED_TO_ROUTE"
    | "FIELD_REP_ARRIVED"
    | "VERIFICATION_SCAN"
    | "VERIFIED_RESOLUTION";
  message: string;
  observedValue: number | null;
  targetValue: number | null;
  beforeValue: number | null;
  afterValue: number | null;
  createdAt: string;
}
export interface IssueDetail extends IssueSummary {
  opportunity: OpportunityScore;
  events: IssueEventDetail[];
  evidenceScans: Array<{
    id: string;
    imageUrl: string;
    createdAt: string;
    eventType: IssueEventDetail["type"];
  }>;
}
export const issueFiltersSchema = z.object({
  severity: issueSeveritySchema.optional(),
  status: issueStatusSchema.optional(),
  type: issueTypeSchema.optional(),
  region: z.string().trim().max(80).optional(),
  retailerId: z.string().cuid().optional(),
});
export type IssueFilters = z.infer<typeof issueFiltersSchema>;

export const routeOptimizationInputSchema = z
  .object({
    startingLatitude: z.coerce.number().finite().min(-90).max(90),
    startingLongitude: z.coerce.number().finite().min(-180).max(180),
    startingLabel: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .default("Custom starting point"),
    availableMinutes: z.coerce.number().int().min(60).max(600),
    maxStores: z.coerce.number().int().min(1).max(10),
    region: z.string().trim().min(1).max(80).optional(),
    minimumOpportunityScore: z.coerce.number().min(0).max(100).optional(),
  })
  .strict();
export const routeLifecycleInputSchema = z
  .object({ action: z.enum(["START", "COMPLETE", "CANCEL"]) })
  .strict();
export const routeStopUpdateInputSchema = z
  .object({
    status: z.enum(["ARRIVED", "COMPLETED", "SKIPPED"]),
    verificationScanId: z.string().cuid().optional(),
  })
  .strict();
export type RouteOptimizationInput = z.infer<
  typeof routeOptimizationInputSchema
>;
export type RouteLifecycleInput = z.infer<typeof routeLifecycleInputSchema>;
export type RouteStopUpdateInput = z.infer<typeof routeStopUpdateInputSchema>;

export interface RouteIssueOpportunity extends IssueSummary {
  opportunity: OpportunityScore;
}
export interface SmartRouteStop {
  id: string | null;
  order: number;
  storeId: string;
  storeName: string;
  retailer: string;
  address: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  opportunityScore: number;
  status: z.infer<typeof routeStopStatusSchema>;
  distanceFromPreviousKm: number;
  travelMinutes: number;
  serviceMinutes: number;
  selectionReasons: string[];
  issues: RouteIssueOpportunity[];
  arrivedAt: string | null;
  completedAt: string | null;
  verificationScanId: string | null;
}
export interface RouteOptimizationResult {
  routeId: string | null;
  status: z.infer<typeof routeStatusSchema>;
  startingPoint: { latitude: number; longitude: number; label: string };
  availableMinutes: number;
  maxStores: number;
  region: string | null;
  minimumOpportunityScore: number | null;
  candidateStoreCount: number;
  totalDistanceKm: number;
  estimatedDurationMinutes: number;
  opportunityAddressed: number;
  createdAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  stops: SmartRouteStop[];
}
export interface OpportunityNetworkSummary {
  monitoredStores: number;
  openIssues: number;
  highPriorityStores: number;
  generatedAt: string;
}
