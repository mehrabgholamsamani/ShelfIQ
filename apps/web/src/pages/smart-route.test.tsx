import type { RouteOptimizationResult } from "@shelfiq/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RouteSummary } from "./smart-route";

describe("Smart Route summary", () => {
  it("shows operational impact and travel budget clearly", () => {
    const route = {
      routeId: null,
      status: "PLANNED",
      startingPoint: { latitude: 61.49, longitude: 23.76, label: "Tampere" },
      availableMinutes: 180,
      maxStores: 3,
      region: null,
      minimumOpportunityScore: 45,
      candidateStoreCount: 4,
      totalDistanceKm: 18.4,
      estimatedDurationMinutes: 142,
      opportunityAddressed: 271,
      createdAt: null,
      startedAt: null,
      completedAt: null,
      stops: [{ issues: [{}, {}] }, { issues: [{}] }, { issues: [{}, {}] }],
    } as unknown as RouteOptimizationResult;
    render(<RouteSummary route={route} />);
    expect(screen.getByText("18.4 km")).toBeInTheDocument();
    expect(screen.getByText("~2h 22m")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });
});
