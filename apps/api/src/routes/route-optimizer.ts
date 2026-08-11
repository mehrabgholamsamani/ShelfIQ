import { roundMetric } from "@shelfiq/shared";
import type { Coordinate, RoutingProvider } from "./routing-provider.js";

export interface RouteCandidate extends Coordinate {
  storeId: string;
  opportunityScore: number;
}
export interface OrderedCandidate extends RouteCandidate {
  distanceFromPreviousKm: number;
  travelMinutes: number;
  serviceMinutes: number;
}

const SERVICE_MINUTES = 30;
export function optimizeCandidateRoute(
  start: Coordinate,
  candidates: RouteCandidate[],
  availableMinutes: number,
  maxStores: number,
  provider: RoutingProvider,
): OrderedCandidate[] {
  const remaining = [...candidates];
  const selected: RouteCandidate[] = [];
  let cursor = start;
  let usedMinutes = 0;
  while (remaining.length && selected.length < maxStores) {
    const feasible = remaining
      .map((candidate) => {
        const leg = provider.leg(cursor, candidate);
        return {
          candidate,
          leg,
          utility:
            candidate.opportunityScore /
            Math.max(1, leg.travelMinutes + SERVICE_MINUTES),
        };
      })
      .filter(
        ({ leg }) =>
          usedMinutes + leg.travelMinutes + SERVICE_MINUTES <= availableMinutes,
      )
      .sort(
        (left, right) =>
          right.utility - left.utility ||
          right.candidate.opportunityScore - left.candidate.opportunityScore,
      );
    const next = feasible[0];
    if (!next) break;
    selected.push(next.candidate);
    usedMinutes += next.leg.travelMinutes + SERVICE_MINUTES;
    cursor = next.candidate;
    remaining.splice(
      remaining.findIndex(
        (candidate) => candidate.storeId === next.candidate.storeId,
      ),
      1,
    );
  }
  let ordered = nearestNeighbor(start, selected, provider);
  ordered = improveWithTwoOpt(start, ordered, provider);
  while (routeDuration(start, ordered, provider) > availableMinutes)
    ordered.pop();
  let previous = start;
  return ordered.map((candidate) => {
    const leg = provider.leg(previous, candidate);
    previous = candidate;
    return {
      ...candidate,
      distanceFromPreviousKm: roundMetric(leg.distanceKm),
      travelMinutes: leg.travelMinutes,
      serviceMinutes: SERVICE_MINUTES,
    };
  });
}

function nearestNeighbor(
  start: Coordinate,
  candidates: RouteCandidate[],
  provider: RoutingProvider,
): RouteCandidate[] {
  const remaining = [...candidates];
  const ordered: RouteCandidate[] = [];
  let cursor = start;
  while (remaining.length) {
    remaining.sort(
      (left, right) =>
        provider.leg(cursor, left).distanceKm -
          provider.leg(cursor, right).distanceKm ||
        right.opportunityScore - left.opportunityScore,
    );
    const next = remaining.shift()!;
    ordered.push(next);
    cursor = next;
  }
  return ordered;
}

function improveWithTwoOpt(
  start: Coordinate,
  route: RouteCandidate[],
  provider: RoutingProvider,
): RouteCandidate[] {
  let best = [...route];
  let improved = true;
  while (improved) {
    improved = false;
    for (let left = 0; left < best.length - 1; left += 1)
      for (let right = left + 1; right < best.length; right += 1) {
        const candidate = [
          ...best.slice(0, left),
          ...best.slice(left, right + 1).reverse(),
          ...best.slice(right + 1),
        ];
        if (
          routeDistance(start, candidate, provider) + 0.001 <
          routeDistance(start, best, provider)
        ) {
          best = candidate;
          improved = true;
        }
      }
  }
  return best;
}

export const routeDistance = (
  start: Coordinate,
  route: RouteCandidate[],
  provider: RoutingProvider,
): number =>
  route.reduce(
    (state, stop) => ({
      distance: state.distance + provider.leg(state.previous, stop).distanceKm,
      previous: stop,
    }),
    { distance: 0, previous: start },
  ).distance;
export const routeDuration = (
  start: Coordinate,
  route: RouteCandidate[],
  provider: RoutingProvider,
): number =>
  route.reduce(
    (state, stop) => ({
      minutes:
        state.minutes +
        provider.leg(state.previous, stop).travelMinutes +
        SERVICE_MINUTES,
      previous: stop,
    }),
    { minutes: 0, previous: start },
  ).minutes;
