import type {
  DashboardSummary,
  MetricValue,
  StoreListItem,
} from "@shelfiq/shared";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  Store,
} from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnalyticsFiltersBar, defaultFilters } from "../components/filters";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
  StateBadge,
} from "../components/ui";
import { api } from "../lib/api";
import { date, dateTime, percent } from "../lib/format";
import { Link } from "react-router-dom";

export function OverviewPage() {
  const [filters, setFilters] = useState(defaultFilters);
  const key = JSON.stringify(filters);
  const summary = useQuery({
    queryKey: ["dashboard-summary", key],
    queryFn: () => api.dashboardSummary(filters),
  });
  const trends = useQuery({
    queryKey: ["dashboard-trends", key],
    queryFn: () => api.dashboardTrends(filters),
  });
  const details = useQuery({
    queryKey: ["dashboard-details", key],
    queryFn: () => api.dashboardDetails(filters),
  });
  const loading = summary.isLoading || trends.isLoading || details.isLoading;
  const error = summary.error ?? trends.error ?? details.error;
  const retry = () => {
    void summary.refetch();
    void trends.refetch();
    void details.refetch();
  };
  return (
    <>
      <PageHeader title="Overview" />
      <AnalyticsFiltersBar filters={filters} onChange={setFilters} />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} retry={retry} />
      ) : summary.data && trends.data && details.data ? (
        <>
          <Kpis summary={summary.data} />
          {trends.data.length ? (
            <div className="mt-7 grid gap-6 xl:grid-cols-5">
              <div className="card p-5 md:p-6 xl:col-span-3">
                <SectionTitle
                  title="Compliance & availability"
                  subtitle="Weekly network performance (%)"
                />
                <ResponsiveContainer width="100%" height={290}>
                  <AreaChart data={trends.data}>
                    <defs>
                      <linearGradient
                        id="compliance"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#27845b"
                          stopOpacity={0.2}
                        />
                        <stop
                          offset="95%"
                          stopColor="#27845b"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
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
                    <YAxis
                      domain={[0, 100]}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      labelFormatter={(value) => date(String(value))}
                      formatter={(value) => percent(Number(value))}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="compliance"
                      stroke="#27845b"
                      strokeWidth={2.5}
                      fill="url(#compliance)"
                      name="Compliance"
                      activeDot={{ r: 5, strokeWidth: 3, stroke: "#fff" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="availability"
                      stroke="#e99a22"
                      strokeWidth={2}
                      fill="transparent"
                      name="Availability"
                      activeDot={{ r: 4, strokeWidth: 3, stroke: "#fff" }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="card p-5 md:p-6 xl:col-span-2">
                <SectionTitle
                  title="Share of shelf"
                  subtitle="NorthPeak share of observed facings"
                />
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart data={trends.data}>
                    <CartesianGrid
                      stroke="#e8edea"
                      strokeDasharray="3 5"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="period"
                      tickFormatter={(value: string) =>
                        new Date(value).toLocaleDateString("en-FI", {
                          month: "short",
                          day: "numeric",
                        })
                      }
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip formatter={(value) => percent(Number(value))} />
                    <Bar
                      dataKey="shelfShare"
                      name="Shelf share"
                      fill="#15392c"
                      radius={[7, 7, 2, 2]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                title="No trend data"
                message="Try widening the selected date range."
              />
            </div>
          )}
          <div className="mt-7 grid gap-6 xl:grid-cols-3">
            <div className="card xl:col-span-2">
              <div className="p-5 pb-2">
                <SectionTitle
                  title="Stores needing attention"
                  subtitle="Prioritized by lowest compliance score"
                />
              </div>
              {details.data.worstStores.length ? (
                <StoreTable stores={details.data.worstStores} />
              ) : (
                <EmptyState
                  title="No stores found"
                  message="No stores match the active filters."
                />
              )}
            </div>
            <div className="card p-5 md:p-6">
              <SectionTitle
                title="Category performance"
                subtitle="Latest observations in selected period"
              />
              <div className="space-y-5">
                {details.data.categories.map((category) => (
                  <div key={category.id}>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="font-medium">{category.name}</span>
                      <span className="font-semibold">
                        {percent(category.availability)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100">
                      <div
                        className="h-1.5 rounded-full bg-pine-500 transition-[width] duration-300"
                        style={{ width: `${category.availability}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                      <span>Facing {percent(category.facingCompliance)}</span>
                      <span>Shelf {percent(category.shelfShare)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="card mt-7">
            <div className="p-5 pb-2">
              <SectionTitle
                title="Recent store visits"
                subtitle="Latest completed shelf audits"
              />
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Store</th>
                    <th>Visited</th>
                    <th>Images</th>
                    <th>Scan score</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {details.data.recentVisits.map((visit) => (
                    <tr key={visit.id}>
                      <td className="font-medium text-ink">
                        {visit.storeName}
                      </td>
                      <td>{dateTime(visit.visitedAt)}</td>
                      <td>{visit.imageCount}</td>
                      <td>{percent(visit.compliance)}</td>
                      <td className="text-right">
                        <Link
                          to={`/visits/${visit.id}`}
                          className="font-semibold text-pine-700 hover:underline"
                        >
                          Open visit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}

const kpiConfig: Array<{
  key: keyof DashboardSummary;
  label: string;
  icon: typeof Store;
  format: (value: number) => string;
}> = [
  {
    key: "storeCompliance",
    label: "Store compliance",
    icon: CheckCircle2,
    format: percent,
  },
  { key: "availability", label: "Availability", icon: Eye, format: percent },
  { key: "shelfShare", label: "Shelf share", icon: Store, format: percent },
  {
    key: "executionGaps",
    label: "Execution gaps",
    icon: AlertCircle,
    format: (value) => String(value),
  },
];
function Kpis({ summary }: { summary: DashboardSummary }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpiConfig.map(({ key, label, icon: Icon, format }) => {
        const metric = summary[key] as MetricValue;
        return (
          <article
            key={key}
            className={`card metric-card p-5 md:p-6 ${key === "storeCompliance" ? "bg-pine-900 text-white" : ""}`}
          >
            <div className="flex items-start justify-between">
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl ${key === "storeCompliance" ? "bg-white/10 text-[#c8ef68] ring-1 ring-inset ring-white/10" : "bg-pine-50 text-pine-700"}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              {metric.change !== null && (
                <span
                  className={`inline-flex items-center text-xs font-semibold ${key === "storeCompliance" ? "text-pine-100/75" : metric.change >= 0 ? "text-emerald-600" : "text-rose-600"}`}
                >
                  {metric.change >= 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {Math.abs(metric.change).toFixed(1)} pts
                </span>
              )}
            </div>
            <p
              className={`relative z-10 mt-5 text-sm ${key === "storeCompliance" ? "text-pine-100/65" : "text-slate-500"}`}
            >
              {label}
            </p>
            <p className="metric-value relative z-10 mt-1 text-[2.15rem] font-semibold leading-none tracking-[-.04em]">
              {format(metric.value)}
            </p>
          </article>
        );
      })}
    </div>
  );
}
function StoreTable({ stores }: { stores: StoreListItem[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Store</th>
            <th>Last visit</th>
            <th>Compliance</th>
            <th>Gaps</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {stores.map((store) => (
            <tr key={store.id}>
              <td>
                <Link
                  to={`/stores/${store.id}`}
                  className="font-semibold text-ink hover:text-pine-700"
                >
                  {store.name}
                </Link>
                <span className="block text-xs text-slate-500">
                  {store.city} · {store.retailer}
                </span>
              </td>
              <td>{date(store.lastVisitAt)}</td>
              <td className="font-semibold">{percent(store.compliance)}</td>
              <td>{store.openGaps}</td>
              <td>
                <StateBadge state={store.state} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
