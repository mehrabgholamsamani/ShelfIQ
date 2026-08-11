export interface Coordinate {
  latitude: number;
  longitude: number;
}
export interface RouteLeg {
  distanceKm: number;
  travelMinutes: number;
}
export interface RoutingProvider {
  leg(from: Coordinate, to: Coordinate): RouteLeg;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;
export class StraightLineRoutingProvider implements RoutingProvider {
  constructor(private readonly averageSpeedKmh = 45) {}
  leg(from: Coordinate, to: Coordinate): RouteLeg {
    const earthRadiusKm = 6371;
    const latitudeDelta = radians(to.latitude - from.latitude);
    const longitudeDelta = radians(to.longitude - from.longitude);
    const a =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(radians(from.latitude)) *
        Math.cos(radians(to.latitude)) *
        Math.sin(longitudeDelta / 2) ** 2;
    const distanceKm =
      earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return {
      distanceKm,
      travelMinutes:
        distanceKm === 0
          ? 0
          : Math.max(1, Math.ceil((distanceKm / this.averageSpeedKmh) * 60)),
    };
  }
}
