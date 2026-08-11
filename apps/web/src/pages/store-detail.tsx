import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, MapPin, Store } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
  StateBadge,
} from "../components/ui";
import { api } from "../lib/api";
import { date, dateTime, percent } from "../lib/format";

export function StoreDetailPage() {
  const { id = "" } = useParams();
  const store = useQuery({
    queryKey: ["store", id],
    queryFn: () => api.store(id),
    enabled: Boolean(id),
  });
  if (store.isLoading)
    return <LoadingState label="Loading store performance…" />;
  if (store.error)
    return (
      <ErrorState
        message={store.error.message}
        retry={() => void store.refetch()}
      />
    );
  if (!store.data) return null;
  const data = store.data;
  return (
    <>
      <Link
        to="/stores"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to stores
      </Link>
      <PageHeader
        eyebrow={`${data.retailer} · ${data.region}`}
        title={data.name}
        description={data.address}
        action={<StateBadge state={data.state} />}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Store compliance" value={percent(data.compliance)} />
        <Metric label="Availability" value={percent(data.availability)} />
        <Metric label="Shelf share" value={percent(data.shelfShare)} />
        <Metric label="Last visit" value={date(data.lastVisitAt)} />
      </div>
      <div className="mt-7 grid gap-6 xl:grid-cols-5">
        <div className="card p-5 md:p-6 xl:col-span-3">
          <SectionTitle
            title="Compliance history"
            subtitle="Recent shelf audit scores"
          />
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data.trends}>
              <CartesianGrid
                stroke="#e8edea"
                strokeDasharray="3 5"
                vertical={false}
              />
              <XAxis
                dataKey="period"
                tickFormatter={(value: string) => date(value)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis domain={[0, 100]} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(value) => percent(Number(value))}
                labelFormatter={(value) => date(String(value))}
              />
              <Line
                type="monotone"
                dataKey="compliance"
                stroke="#27845b"
                strokeWidth={3}
                dot={{ r: 3, fill: "#27845b" }}
                activeDot={{ r: 5, strokeWidth: 3, stroke: "#fff" }}
                name="Compliance"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card p-5 md:p-6 xl:col-span-2">
          <SectionTitle title="Store context" />
          <dl className="space-y-4 text-sm">
            <Info icon={Store} label="Retailer" value={data.retailer} />
            <Info
              icon={MapPin}
              label="Location"
              value={`${data.city}, ${data.region}`}
            />
            <Info
              icon={CalendarDays}
              label="Audit history"
              value={`${data.visits.length} recent visits`}
            />
          </dl>
          <div className="mt-6 rounded-2xl bg-pine-900 p-5 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-pine-100/60">
              Open execution gaps
            </p>
            <p className="metric-value mt-2 text-3xl font-semibold tracking-[-.04em]">
              {data.openGaps}
            </p>
            <p className="mt-1 text-xs text-pine-100/65">
              Missing required products and facings
            </p>
          </div>
        </div>
      </div>
      <div className="card mt-7">
        <div className="flex items-center justify-between p-5 pb-2">
          <SectionTitle title="Open issues" />
          <Link to="/issues" className="text-xs font-semibold text-pine-700">
            All issues →
          </Link>
        </div>
        {data.openIssues.length ? (
          <div className="grid gap-3 p-5 pt-2 md:grid-cols-2">
            {data.openIssues.slice(0, 6).map((issue) => (
              <Link
                to={`/issues/${issue.id}`}
                key={issue.id}
                className="card-flat interactive-card p-4"
              >
                <div className="flex justify-between gap-2">
                  <span className="text-xs font-bold text-rose-700">
                    {issue.severity}
                  </span>
                  <span className="text-xs text-slate-500">
                    {issue.occurrenceCount} occurrence
                    {issue.occurrenceCount === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  {issue.product ?? issue.category}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {issue.type.replaceAll("_", " ")}
                  {issue.observedValue !== null && issue.targetValue !== null
                    ? ` · ${issue.observedValue} observed / ${issue.targetValue} target`
                    : ""}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="p-5 pt-2 text-sm text-slate-500">
            No open issues for this store.
          </p>
        )}
      </div>
      <div className="card mt-7">
        <div className="p-5 pb-2">
          <SectionTitle
            title="Product compliance"
            subtitle="Latest completed visit compared with store targets"
          />
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Observed facings</th>
                <th>Target facings</th>
                <th>Availability</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.productCompliance.map((row) => (
                <tr key={row.productId}>
                  <td className="font-semibold text-ink">{row.product}</td>
                  <td>{row.brand}</td>
                  <td>{row.observedFacings}</td>
                  <td>{row.targetFacings}</td>
                  <td>{row.available ? "Available" : "Missing"}</td>
                  <td>
                    <StateBadge state={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card mt-7">
        <div className="p-5 pb-2">
          <SectionTitle title="Recent visits" />
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Visit time</th>
                <th>Status</th>
                <th>Images</th>
                <th>Scan score</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.visits.map((visit) => (
                <tr key={visit.id}>
                  <td>{dateTime(visit.visitedAt)}</td>
                  <td>{visit.status.replace("_", " ")}</td>
                  <td>{visit.imageCount}</td>
                  <td>{percent(visit.compliance)}</td>
                  <td className="text-right">
                    <Link
                      className="font-semibold text-pine-700 hover:underline"
                      to={`/visits/${visit.id}`}
                    >
                      View visit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-flat p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="metric-value mt-2 text-2xl font-semibold tracking-[-.03em]">
        {value}
      </p>
    </div>
  );
}
function Info({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Store;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200/60">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="font-medium">{value}</dd>
      </div>
    </div>
  );
}
