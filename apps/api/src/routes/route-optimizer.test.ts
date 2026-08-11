import { describe, expect, it } from "vitest";
import { optimizeCandidateRoute } from "./route-optimizer.js";
import { StraightLineRoutingProvider } from "./routing-provider.js";

describe("Smart Route optimization", () => {
  const provider = new StraightLineRoutingProvider();
  it("balances opportunity with travel and stays inside time/store constraints", () => {
    const start = { latitude: 61.4978, longitude: 23.761 };
    const route = optimizeCandidateRoute(
      start,
      [
        {
          storeId: "near-high",
          latitude: 61.51,
          longitude: 23.77,
          opportunityScore: 88,
        },
        {
          storeId: "near-medium",
          latitude: 61.52,
          longitude: 23.79,
          opportunityScore: 72,
        },
        {
          storeId: "far-high",
          latitude: 60.17,
          longitude: 24.94,
          opportunityScore: 95,
        },
      ],
      120,
      3,
      provider,
    );
    expect(route.map((stop) => stop.storeId)).toEqual([
      "near-high",
      "near-medium",
    ]);
    expect(
      route.reduce(
        (sum, stop) => sum + stop.travelMinutes + stop.serviceMinutes,
        0,
      ),
    ).toBeLessThanOrEqual(120);
  });
  it("calculates zero travel at the same coordinate", () =>
    expect(
      provider.leg(
        { latitude: 1, longitude: 2 },
        { latitude: 1, longitude: 2 },
      ),
    ).toEqual({ distanceKm: 0, travelMinutes: 0 }));
});
