import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.js";
import type { AppServices } from "./services/types.js";

const summary = {
  storeCompliance: { value: 82, change: 2 },
  availability: { value: 91, change: 1 },
  shelfShare: { value: 34, change: -1 },
  executionGaps: { value: 12, change: null },
  storeCount: 25,
  visitCount: 325,
};
const route = {
  routeId: null,
  status: "PLANNED" as const,
  startingPoint: {
    latitude: 61.4978,
    longitude: 23.761,
    label: "Tampere city centre",
  },
  availableMinutes: 180,
  maxStores: 3,
  region: null,
  minimumOpportunityScore: null,
  candidateStoreCount: 0,
  totalDistanceKm: 0,
  estimatedDurationMinutes: 0,
  opportunityAddressed: 0,
  createdAt: null,
  startedAt: null,
  completedAt: null,
  stops: [],
};
const services: AppServices = {
  analytics: {
    summary: vi.fn(async () => summary),
    trends: vi.fn(async () => []),
    details: vi.fn(async () => ({
      worstStores: [],
      categories: [],
      recentVisits: [],
    })),
  },
  catalog: {
    stores: vi.fn(async () => []),
    store: vi.fn(),
    storeVisits: vi.fn(async () => []),
    visit: vi.fn(),
    scan: vi.fn(),
    products: vi.fn(async () => []),
    categories: vi.fn(async () => []),
    retailers: vi.fn(async () => []),
    regions: vi.fn(async () => []),
  },
  scans: {
    create: vi.fn(async () => ({
      scanId: "scan-new",
      status: "QUEUED" as const,
    })),
    status: vi.fn(async () => ({
      scanId: "scan-new",
      status: "FAILED" as const,
      progressStep: "FAILED" as const,
      createdAt: "2026-08-11T10:00:00.000Z",
      processedAt: null,
      error: "Shelf analysis is temporarily unavailable.",
    })),
  },
  issues: { list: vi.fn(async () => []), detail: vi.fn() },
  storage: {
    save: vi.fn(),
    read: vi.fn(async () => new Uint8Array()),
    remove: vi.fn(),
  },
  routes: {
    opportunitySummary: vi.fn(async () => ({
      monitoredStores: 25,
      openIssues: 3,
      highPriorityStores: 2,
      generatedAt: "2026-08-11T10:00:00.000Z",
    })),
    optimize: vi.fn(async () => route),
    create: vi.fn(async () => ({
      ...route,
      routeId: "route-1",
      createdAt: "2026-08-11T10:00:00.000Z",
    })),
    detail: vi.fn(),
    updateRoute: vi.fn(),
    updateStop: vi.fn(),
  },
};
let app: Awaited<ReturnType<typeof buildApp>> | undefined;
afterEach(async () => {
  await app?.close();
  vi.clearAllMocks();
});

describe("API routes", () => {
  it("returns the dashboard summary and passes parsed dates to the service", async () => {
    app = await buildApp(services);
    const response = await app.inject({
      method: "GET",
      url: "/api/dashboard/summary?dateFrom=2026-06-01&region=Uusimaa",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(summary);
    expect(services.analytics.summary).toHaveBeenCalledWith(
      expect.objectContaining({
        dateFrom: new Date("2026-06-01"),
        region: "Uusimaa",
      }),
    );
  });
  it("rejects inverted date filters with a consistent error envelope", async () => {
    app = await buildApp(services);
    const response = await app.inject({
      method: "GET",
      url: "/api/dashboard/trends?dateFrom=2026-08-01&dateTo=2026-07-01",
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("VALIDATION_ERROR");
  });
  it("passes store search and compliance filters", async () => {
    app = await buildApp(services);
    const response = await app.inject({
      method: "GET",
      url: "/api/stores?search=harbour&complianceMin=65",
    });
    expect(response.statusCode).toBe(200);
    expect(services.catalog.stores).toHaveBeenCalledWith(
      expect.objectContaining({ search: "harbour", complianceMin: 65 }),
    );
  });
  it("creates an asynchronous scan from multipart input", async () => {
    app = await buildApp(services);
    const boundary = "ShelfIQBoundary";
    const body = `--${boundary}\r\nContent-Disposition: form-data; name="storeId"\r\n\r\ncma123456789012345678901\r\n--${boundary}\r\nContent-Disposition: form-data; name="categoryId"\r\n\r\ncma123456789012345678902\r\n--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="shelf.png"\r\nContent-Type: image/png\r\n\r\nimage-bytes\r\n--${boundary}--\r\n`;
    const response = await app.inject({
      method: "POST",
      url: "/api/scans",
      headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      payload: body,
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ scanId: "scan-new", status: "QUEUED" });
    expect(services.scans.create).toHaveBeenCalled();
  });
  it("returns a safe failed scan status", async () => {
    app = await buildApp(services);
    const response = await app.inject({
      method: "GET",
      url: "/api/scans/scan-new/status",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().error).toBe(
      "Shelf analysis is temporarily unavailable.",
    );
  });
  it("validates and forwards Smart Route optimization input", async () => {
    app = await buildApp(services);
    const response = await app.inject({
      method: "POST",
      url: "/api/routes/optimize",
      payload: {
        startingLatitude: 61.4978,
        startingLongitude: 23.761,
        startingLabel: "Tampere city centre",
        availableMinutes: 180,
        maxStores: 3,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(services.routes.optimize).toHaveBeenCalledWith(
      expect.objectContaining({ availableMinutes: 180, maxStores: 3 }),
    );
  });
});
