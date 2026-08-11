import type { IssueFilters } from "@shelfiq/shared";
import { useQuery } from "@tanstack/react-query";
import { Filter } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "../components/ui";
import { api } from "../lib/api";
import { date } from "../lib/format";
const severityStyle = {
  CRITICAL: "bg-rose-100 text-rose-800",
  HIGH: "bg-orange-100 text-orange-800",
  MEDIUM: "bg-amber-100 text-amber-800",
  LOW: "bg-slate-100 text-slate-700",
} as const;
export function IssuesPage() {
  const [filters, setFilters] = useState<IssueFilters>({});
  const retailers = useQuery({
    queryKey: ["retailers"],
    queryFn: api.retailers,
  });
  const regions = useQuery({ queryKey: ["regions"], queryFn: api.regions });
  const issues = useQuery({
    queryKey: ["issues", filters],
    queryFn: () => api.issues(filters),
  });
  const update = (key: keyof IssueFilters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value || undefined }));
  return (
    <>
      <PageHeader title="Issues" />
      <div className="card-flat mb-7 grid gap-4 p-4 sm:grid-cols-2 md:p-5 xl:grid-cols-5">
        <Select
          label="Severity"
          value={filters.severity}
          values={["LOW", "MEDIUM", "HIGH", "CRITICAL"]}
          onChange={(v) => update("severity", v)}
        />
        <Select
          label="Status"
          value={filters.status}
          values={["OPEN", "ASSIGNED", "RESOLVED"]}
          onChange={(v) => update("status", v)}
        />
        <Select
          label="Issue type"
          value={filters.type}
          values={[
            "OUT_OF_STOCK",
            "LOW_FACINGS",
            "ASSORTMENT_GAP",
            "SHELF_SHARE_GAP",
          ]}
          onChange={(v) => update("type", v)}
        />
        <label>
          <span className="label">Region</span>
          <select
            className="control"
            value={filters.region ?? ""}
            onChange={(e) => update("region", e.target.value)}
          >
            <option value="">All regions</option>
            {regions.data?.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label>
          <span className="label">Retailer</span>
          <select
            className="control"
            value={filters.retailerId ?? ""}
            onChange={(e) => update("retailerId", e.target.value)}
          >
            <option value="">All retailers</option>
            {retailers.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {issues.isLoading ? (
        <LoadingState label="Loading execution issues…" />
      ) : issues.error ? (
        <ErrorState
          message={issues.error.message}
          retry={() => void issues.refetch()}
        />
      ) : !issues.data?.length ? (
        <EmptyState
          title="No issues match"
          message="Adjust the filters or analyze a new shelf."
        />
      ) : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Store</th>
                <th>Problem</th>
                <th>Product</th>
                <th>First seen</th>
                <th>Last seen</th>
                <th>Occurrences</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {issues.data.map((issue) => (
                <tr key={issue.id}>
                  <td>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${severityStyle[issue.severity]}`}
                    >
                      {issue.severity}
                    </span>
                  </td>
                  <td>
                    <Link
                      to={`/issues/${issue.id}`}
                      className="font-semibold text-ink hover:text-pine-700"
                    >
                      {issue.storeName}
                    </Link>
                    <small className="block text-slate-500">
                      {issue.retailer} · {issue.region}
                    </small>
                  </td>
                  <td>{issue.type.replaceAll("_", " ")}</td>
                  <td>{issue.product ?? issue.category ?? "Category"}</td>
                  <td>{date(issue.firstSeenAt)}</td>
                  <td>{date(issue.lastSeenAt)}</td>
                  <td className="font-semibold">{issue.occurrenceCount}</td>
                  <td>{issue.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
function Select({
  label,
  value,
  values,
  onChange,
}: {
  label: string;
  value: string | undefined;
  values: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="label">
        <Filter className="mr-1 inline h-3 w-3" />
        {label}
      </span>
      <select
        className="control"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All</option>
        {values.map((item) => (
          <option key={item} value={item}>
            {item.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </label>
  );
}
