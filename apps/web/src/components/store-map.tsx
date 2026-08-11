import type { StoreListItem } from "@shelfiq/shared";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { Link } from "react-router-dom";
import { percent } from "../lib/format";
const color = {
  GOOD: "#27845b",
  WARNING: "#e99a22",
  CRITICAL: "#e34b5f",
} as const;
export function StoreMap({ stores }: { stores: StoreListItem[] }) {
  return (
    <MapContainer
      center={[62.1, 25.3]}
      zoom={5}
      scrollWheelZoom
      className="h-[500px] w-full rounded-[1.15rem] md:h-[550px]"
      aria-label="Store compliance map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {stores.map((store) => (
        <CircleMarker
          key={store.id}
          center={[store.latitude, store.longitude]}
          radius={9}
          pathOptions={{
            color: "#fff",
            weight: 3,
            fillColor: color[store.state],
            fillOpacity: 1,
          }}
        >
          <Popup>
            <div className="min-w-48">
              <p className="font-bold text-ink">{store.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {store.city} · {store.retailer}
              </p>
              <div className="my-3 flex justify-between border-y border-slate-100 py-2 text-xs">
                <span>Compliance</span>
                <strong>{percent(store.compliance)}</strong>
              </div>
              <Link
                to={`/stores/${store.id}`}
                className="font-semibold text-pine-700"
              >
                View store →
              </Link>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
