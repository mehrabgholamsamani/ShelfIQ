import type { StoresFilters } from "@shelfiq/shared";
import { useQuery } from "@tanstack/react-query";
import { ListFilter, MapPin, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { StoreMap } from "../components/store-map";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StateBadge,
} from "../components/ui";
import { api } from "../lib/api";
import { date, percent } from "../lib/format";

export function StoresPage() {
  const [filters, setFilters] = useState<StoresFilters>({});
  const retailers = useQuery({
    queryKey: ["retailers"],
    queryFn: api.retailers,
  });
  const regions = useQuery({ queryKey: ["regions"], queryFn: api.regions });
  const stores = useQuery({
    queryKey: ["stores", filters],
    queryFn: () => api.stores(filters),
  });
  const update = (
    key: keyof StoresFilters,
    value: string | number | undefined,
  ) => setFilters((current) => ({ ...current, [key]: value }));
  return (
    <>
      <PageHeader title="Stores" />
      <div className="card-flat mb-7 grid gap-4 p-4 md:grid-cols-4 md:p-5">
        <label className="md:col-span-1">
          <span className="label">Search</span>
          <span className="relative block">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              className="control pl-9"
              placeholder="Store, city or retailer"
              value={filters.search ?? ""}
              onChange={(event) =>
                update("search", event.target.value || undefined)
              }
            />
          </span>
        </label>
        <label>
          <span className="label">Region</span>
          <select
            className="control"
            value={filters.region ?? ""}
            onChange={(event) =>
              update("region", event.target.value || undefined)
            }
          >
            <option value="">All regions</option>
            {regions.data?.map((region) => (
              <option key={region}>{region}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Retailer</span>
          <select
            className="control"
            value={filters.retailerId ?? ""}
            onChange={(event) =>
              update("retailerId", event.target.value || undefined)
            }
          >
            <option value="">All retailers</option>
            {retailers.data?.map((retailer) => (
              <option key={retailer.id} value={retailer.id}>
                {retailer.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Compliance</span>
          <select
            className="control"
            value={filters.complianceMax ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              setFilters((current) => ({
                ...current,
                complianceMin: value === "100" ? 85 : undefined,
                complianceMax: value ? Number(value) : undefined,
              }));
            }}
          >
            <option value="">All scores</option>
            <option value="64">Critical (&lt;65%)</option>
            <option value="84">Warning (&lt;85%)</option>
            <option value="100">Good (85%+)</option>
          </select>
        </label>
      </div>
      {stores.isLoading ? (
        <LoadingState label="Loading store network…" />
      ) : stores.error ? (
        <ErrorState
          message={stores.error.message}
          retry={() => void stores.refetch()}
        />
      ) : !stores.data?.length ? (
        <EmptyState
          title="No stores match"
          message="Adjust the filters to see more of the network."
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
          <div className="map-shell p-1.5">
            <StoreMap stores={stores.data} />
            <div className="flex flex-wrap gap-4 px-3 pb-2 pt-3 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                <MapPin className="mr-1 inline h-3.5 w-3.5" />
                {stores.data.length} stores
              </span>
              <span>
                <i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />
                Good
              </span>
              <span>
                <i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />
                Warning
              </span>
              <span>
                <i className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-500" />
                Critical
              </span>
            </div>
          </div>
          <div className="card max-h-[608px] overflow-auto">
            <div className="floating-toolbar sticky top-0 z-10 flex items-center justify-between px-5 py-4">
              <h2 className="font-semibold">
                <ListFilter className="mr-2 inline h-4 w-4 text-pine-600" />
                Store list
              </h2>
              <span className="text-xs text-slate-500">
                Sorted by compliance
              </span>
            </div>
            {[...stores.data]
              .sort((a, b) => a.compliance - b.compliance)
              .map((store) => (
                <Link
                  to={`/stores/${store.id}`}
                  key={store.id}
                  className="pressable block border-b border-slate-100/80 p-4 transition last:border-0 hover:bg-pine-50/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {store.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {store.city} · {store.retailer}
                      </p>
                    </div>
                    <StateBadge state={store.state} />
                  </div>
                  <div className="mt-3 grid grid-cols-3 text-xs">
                    <span>
                      <small className="block text-slate-400">Compliance</small>
                      <strong>{percent(store.compliance)}</strong>
                    </span>
                    <span>
                      <small className="block text-slate-400">
                        Availability
                      </small>
                      <strong>{percent(store.availability)}</strong>
                    </span>
                    <span>
                      <small className="block text-slate-400">Last visit</small>
                      <strong>{date(store.lastVisitAt)}</strong>
                    </span>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
