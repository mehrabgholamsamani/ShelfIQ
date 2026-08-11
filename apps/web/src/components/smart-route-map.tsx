import type { RouteOptimizationResult } from "@shelfiq/shared";
import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";

function FitRoute({ route }: { route: RouteOptimizationResult }) {
  const map = useMap();
  useEffect(() => {
    const points: [[number, number], ...[number, number][]] = [
      [route.startingPoint.latitude, route.startingPoint.longitude],
      ...route.stops.map(
        (stop) => [stop.latitude, stop.longitude] as [number, number],
      ),
    ];
    if (points.length > 1) map.fitBounds(points, { padding: [36, 36] });
  }, [map, route]);
  return null;
}
export function SmartRouteMap({
  route,
  selectedStopId,
  onSelect,
}: {
  route: RouteOptimizationResult;
  selectedStopId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const points: [[number, number], ...[number, number][]] = [
    [route.startingPoint.latitude, route.startingPoint.longitude],
    ...route.stops.map(
      (stop) => [stop.latitude, stop.longitude] as [number, number],
    ),
  ];
  return (
    <MapContainer
      center={points[0]}
      zoom={11}
      scrollWheelZoom
      className="h-[470px] w-full rounded-[1.15rem] md:h-[620px]"
      aria-label="Optimized field route map"
    >
      <FitRoute route={route} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Polyline
        positions={points}
        pathOptions={{ color: "#ffffff", weight: 9, opacity: 0.78 }}
      />
      <Polyline
        positions={points}
        pathOptions={{
          color: "#27845b",
          weight: 4.5,
          opacity: 0.95,
        }}
      />
      <CircleMarker
        center={points[0]}
        radius={8}
        pathOptions={{
          color: "#15392c",
          fillColor: "#c8ef68",
          fillOpacity: 1,
          weight: 3,
        }}
      >
        <Tooltip direction="top">Start: {route.startingPoint.label}</Tooltip>
      </CircleMarker>
      {route.stops.map((stop) => (
        <CircleMarker
          key={stop.storeId}
          center={[stop.latitude, stop.longitude]}
          radius={selectedStopId === (stop.id ?? stop.storeId) ? 17 : 14}
          eventHandlers={{ click: () => onSelect(stop.id ?? stop.storeId) }}
          pathOptions={{
            color: "#fff",
            fillColor:
              stop.status === "COMPLETED"
                ? "#27845b"
                : stop.status === "SKIPPED"
                  ? "#94a3b8"
                  : "#15392c",
            fillOpacity: 1,
            weight: 3,
          }}
        >
          <Tooltip
            permanent
            direction="center"
            className="route-number-tooltip"
          >
            {stop.order}
          </Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
