import type { AnalyticsFilters, LookupItem } from "@shelfiq/shared";
import { useQuery } from "@tanstack/react-query";
import { CalendarRange, SlidersHorizontal } from "lucide-react";
import { api } from "../lib/api";

export const defaultFilters = (): AnalyticsFilters => ({
  dateFrom: new Date("2026-05-12T00:00:00.000Z"),
  dateTo: new Date("2026-08-11T23:59:59.999Z"),
});
const isoDate = (value?: Date) => value?.toISOString().slice(0, 10) ?? "";
export function AnalyticsFiltersBar({
  filters,
  onChange,
}: {
  filters: AnalyticsFilters;
  onChange: (filters: AnalyticsFilters) => void;
}) {
  const retailers = useQuery({
    queryKey: ["retailers"],
    queryFn: api.retailers,
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: api.categories,
  });
  const regions = useQuery({ queryKey: ["regions"], queryFn: api.regions });
  const select = (key: "retailerId" | "region" | "categoryId", value: string) =>
    onChange({ ...filters, [key]: value || undefined });
  return (
    <div className="card-flat mb-7 grid gap-4 p-4 sm:grid-cols-2 md:p-5 xl:grid-cols-[1.5fr_1fr_1fr_1fr_auto]">
      <label>
        <span className="label">
          <CalendarRange className="mr-1 inline h-3 w-3" />
          Date range
        </span>
        <span className="flex items-center gap-2">
          <input
            aria-label="Date from"
            className="control"
            type="date"
            value={isoDate(filters.dateFrom)}
            onChange={(event) =>
              onChange({
                ...filters,
                dateFrom: event.target.value
                  ? new Date(`${event.target.value}T00:00:00.000Z`)
                  : undefined,
              })
            }
          />
          <span className="text-slate-400">–</span>
          <input
            aria-label="Date to"
            className="control"
            type="date"
            value={isoDate(filters.dateTo)}
            onChange={(event) =>
              onChange({
                ...filters,
                dateTo: event.target.value
                  ? new Date(`${event.target.value}T23:59:59.999Z`)
                  : undefined,
              })
            }
          />
        </span>
      </label>
      <FilterSelect
        label="Retailer"
        value={filters.retailerId}
        options={retailers.data}
        onChange={(value) => select("retailerId", value)}
      />
      <FilterSelect
        label="Region"
        value={filters.region}
        options={regions.data?.map((name) => ({ id: name, name }))}
        onChange={(value) => select("region", value)}
      />
      <FilterSelect
        label="Category"
        value={filters.categoryId}
        options={categories.data}
        onChange={(value) => select("categoryId", value)}
      />
      <button
        onClick={() => onChange(defaultFilters())}
        className="pressable mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-pine-700 transition hover:bg-pine-50"
      >
        <SlidersHorizontal className="h-4 w-4" />
        Reset
      </button>
    </div>
  );
}
function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: LookupItem[] | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <select
        className="control"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">All {label.toLowerCase()}s</option>
        {options?.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}
