import {
  complianceStateSchema,
  issueSeveritySchema,
  issueStatusSchema,
  issueTypeSchema,
  matchStatusSchema,
  processingStatusSchema,
  progressStepSchema,
  routeStatusSchema,
  routeStopStatusSchema,
  visitStatusSchema,
} from "@shelfiq/shared";
import { z, type ZodType } from "zod";

const metric = z.object({ value: z.number(), change: z.number().nullable() });
export const dashboardSummaryResponse = z.object({
  storeCompliance: metric,
  availability: metric,
  shelfShare: metric,
  executionGaps: metric,
  storeCount: z.number().int(),
  visitCount: z.number().int(),
});
export const trendResponse = z.object({
  period: z.string().datetime(),
  compliance: z.number(),
  availability: z.number(),
  shelfShare: z.number(),
});
const storeResponse = z.object({
  id: z.string(),
  name: z.string(),
  retailer: z.string(),
  retailerId: z.string(),
  city: z.string(),
  region: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  compliance: z.number(),
  availability: z.number(),
  shelfShare: z.number(),
  openGaps: z.number(),
  state: complianceStateSchema,
  lastVisitAt: z.string().datetime().nullable(),
});
const visitSummaryResponse = z.object({
  id: z.string(),
  storeId: z.string(),
  storeName: z.string(),
  visitedAt: z.string().datetime(),
  status: visitStatusSchema,
  imageCount: z.number().int(),
  compliance: z.number(),
});
const categoryPerformanceResponse = z.object({
  id: z.string(),
  name: z.string(),
  availability: z.number(),
  facingCompliance: z.number(),
  shelfShare: z.number(),
});
export const dashboardDetailsResponse = z.object({
  worstStores: z.array(storeResponse),
  categories: z.array(categoryPerformanceResponse),
  recentVisits: z.array(visitSummaryResponse),
});
export const storesResponse = z.array(storeResponse);
const productComplianceResponse = z.object({
  productId: z.string(),
  product: z.string(),
  brand: z.string(),
  observedFacings: z.number().int(),
  targetFacings: z.number().int(),
  available: z.boolean(),
  status: complianceStateSchema,
});
const issueSummaryResponse = z.object({
  id: z.string(),
  storeId: z.string(),
  storeName: z.string(),
  retailer: z.string(),
  region: z.string(),
  product: z.string().nullable(),
  category: z.string().nullable(),
  type: issueTypeSchema,
  severity: issueSeveritySchema,
  status: issueStatusSchema,
  observedValue: z.number().nullable(),
  targetValue: z.number().nullable(),
  firstSeenAt: z.string().datetime(),
  lastSeenAt: z.string().datetime(),
  occurrenceCount: z.number().int(),
});
export const storeDetailResponse = storeResponse.extend({
  address: z.string(),
  productCompliance: z.array(productComplianceResponse),
  trends: z.array(trendResponse),
  visits: z.array(visitSummaryResponse),
  openIssues: z.array(issueSummaryResponse),
});
export const visitDetailResponse = visitSummaryResponse.extend({
  notes: z.string().nullable(),
  scans: z.array(
    z.object({
      id: z.string(),
      imageUrl: z.string(),
      processingStatus: processingStatusSchema,
      detectionCount: z.number().int(),
    }),
  ),
});
const metricsResponse = z.object({
  availability: z.number(),
  assortmentCompliance: z.number(),
  facingCompliance: z.number(),
  shelfShare: z.number(),
});
export const scanDetailResponse = z.object({
  id: z.string(),
  visitId: z.string(),
  storeId: z.string(),
  storeName: z.string(),
  visitedAt: z.string().datetime(),
  imageUrl: z.string(),
  processingStatus: processingStatusSchema,
  processedAt: z.string().datetime().nullable(),
  metrics: metricsResponse.nullable(),
  warnings: z.array(z.string()),
  detections: z.array(
    z.object({
      id: z.string(),
      product: z.string(),
      brand: z.string(),
      confidence: z.number(),
      facings: z.number().int(),
      targetFacings: z.number().int(),
      status: complianceStateSchema,
      matchStatus: matchStatusSchema,
      candidateSku: z.string().nullable(),
      bbox: z.object({
        x: z.number(),
        y: z.number(),
        width: z.number(),
        height: z.number(),
      }),
    }),
  ),
});
export const scanCreateResponse = z.object({
  scanId: z.string(),
  status: z.literal("QUEUED"),
});
export const scanStatusResponse = z.object({
  scanId: z.string(),
  status: processingStatusSchema,
  progressStep: progressStepSchema,
  createdAt: z.string().datetime(),
  processedAt: z.string().datetime().nullable(),
  error: z.string().nullable(),
});
export const issuesResponse = z.array(issueSummaryResponse);
const opportunityComponentsResponse = z.object({
  severity: z.number(),
  persistence: z.number(),
  gap: z.number(),
  storePriority: z.number(),
  productPriority: z.number(),
  recency: z.number(),
});
const opportunityResponse = z.object({
  score: z.number().min(0).max(100),
  label: z.enum(["Low Priority", "Medium Priority", "High Priority"]),
  components: opportunityComponentsResponse,
  reasons: z.array(z.string()),
});
const issueOpportunityResponse = issueSummaryResponse.extend({
  opportunity: opportunityResponse,
});
export const issueDetailResponse = issueSummaryResponse.extend({
  opportunity: opportunityResponse,
  events: z.array(
    z.object({
      id: z.string(),
      scanId: z.string().nullable(),
      routeStopId: z.string().nullable(),
      type: z.enum([
        "DETECTED",
        "STATUS_CHANGED",
        "RESOLVED",
        "ADDED_TO_ROUTE",
        "FIELD_REP_ARRIVED",
        "VERIFICATION_SCAN",
        "VERIFIED_RESOLUTION",
      ]),
      message: z.string(),
      observedValue: z.number().nullable(),
      targetValue: z.number().nullable(),
      beforeValue: z.number().nullable(),
      afterValue: z.number().nullable(),
      createdAt: z.string().datetime(),
    }),
  ),
  evidenceScans: z.array(
    z.object({
      id: z.string(),
      imageUrl: z.string(),
      createdAt: z.string().datetime(),
      eventType: z.enum([
        "DETECTED",
        "STATUS_CHANGED",
        "RESOLVED",
        "ADDED_TO_ROUTE",
        "FIELD_REP_ARRIVED",
        "VERIFICATION_SCAN",
        "VERIFIED_RESOLUTION",
      ]),
    }),
  ),
});
export const productResponse = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string(),
  brand: z.string(),
  brandId: z.string(),
  category: z.string(),
  categoryId: z.string(),
  sizeMl: z.number().int(),
});
export const lookupResponse = z.object({ id: z.string(), name: z.string() });

export function validateResponse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new Error(
      `Response contract validation failed: ${result.error.message}`,
    );
  return result.data;
}
export const arrays = {
  trends: z.array(trendResponse),
  visits: z.array(visitSummaryResponse),
  products: z.array(productResponse),
  lookups: z.array(lookupResponse),
  regions: z.array(z.string()),
};
const routeStopResponse = z.object({
  id: z.string().nullable(),
  order: z.number().int(),
  storeId: z.string(),
  storeName: z.string(),
  retailer: z.string(),
  address: z.string(),
  city: z.string(),
  region: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  opportunityScore: z.number(),
  status: routeStopStatusSchema,
  distanceFromPreviousKm: z.number(),
  travelMinutes: z.number().int(),
  serviceMinutes: z.number().int(),
  selectionReasons: z.array(z.string()),
  issues: z.array(issueOpportunityResponse),
  arrivedAt: z.string().datetime().nullable(),
  completedAt: z.string().datetime().nullable(),
  verificationScanId: z.string().nullable(),
});
export const routeResponse = z.object({
  routeId: z.string().nullable(),
  status: routeStatusSchema,
  startingPoint: z.object({
    latitude: z.number(),
    longitude: z.number(),
    label: z.string(),
  }),
  availableMinutes: z.number().int(),
  maxStores: z.number().int(),
  region: z.string().nullable(),
  minimumOpportunityScore: z.number().nullable(),
  candidateStoreCount: z.number().int(),
  totalDistanceKm: z.number(),
  estimatedDurationMinutes: z.number().int(),
  opportunityAddressed: z.number(),
  createdAt: z.string().datetime().nullable(),
  startedAt: z.string().datetime().nullable(),
  completedAt: z.string().datetime().nullable(),
  stops: z.array(routeStopResponse),
});
export const opportunityNetworkSummaryResponse = z.object({
  monitoredStores: z.number().int(),
  openIssues: z.number().int(),
  highPriorityStores: z.number().int(),
  generatedAt: z.string().datetime(),
});
