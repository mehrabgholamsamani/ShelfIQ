import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  LoaderCircle,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
  StateBadge,
} from "../components/ui";
import { api, assetUrl } from "../lib/api";
import { dateTime, percent } from "../lib/format";
const steps = [
  ["QUEUED", "Queued"],
  ["ANALYZING", "Analyzing shelf"],
  ["MATCHING", "Matching products"],
  ["CALCULATING", "Calculating metrics"],
  ["COMPLETE", "Complete"],
] as const;
export function ScanDetailPage() {
  const { id = "" } = useParams();
  const status = useQuery({
    queryKey: ["scan-status", id],
    queryFn: () => api.scanStatus(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const value = query.state.data;
      return value && ["COMPLETED", "FAILED"].includes(value.status)
        ? false
        : 1200;
    },
  });
  const scan = useQuery({
    queryKey: ["scan", id],
    queryFn: () => api.scan(id),
    enabled: status.data?.status === "COMPLETED",
  });
  if (status.isLoading) return <LoadingState label="Loading shelf analysis…" />;
  if (status.error)
    return (
      <ErrorState
        message={status.error.message}
        retry={() => void status.refetch()}
      />
    );
  if (!status.data) return null;
  if (status.data.status === "FAILED")
    return (
      <>
        <PageHeader
          eyebrow="Analysis failed"
          title="We couldn’t analyze this shelf"
          description={status.data.error ?? "The scan reached its retry limit."}
        />
        <div className="card p-8 text-center">
          <XCircle className="mx-auto h-10 w-10 text-rose-500" />
          <p className="mt-4 text-sm text-slate-500">
            The stored image is preserved. Try again later or upload a clearer
            image.
          </p>
          <Link to="/analyze" className="action-primary mt-5">
            Analyze another shelf
          </Link>
        </div>
      </>
    );
  if (status.data.status !== "COMPLETED")
    return <Processing status={status.data.progressStep} />;
  if (scan.isLoading)
    return <LoadingState label="Loading completed observations…" />;
  if (scan.error)
    return (
      <ErrorState
        message={scan.error.message}
        retry={() => void scan.refetch()}
      />
    );
  if (!scan.data) return null;
  const data = scan.data;
  return (
    <>
      <Link
        to={`/visits/${data.visitId}`}
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to visit
      </Link>
      <PageHeader
        title={data.storeName}
        description={`Captured ${dateTime(data.visitedAt)} · ${data.detections.length} observations`}
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Validated
          </span>
        }
      />
      {data.metrics && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Availability" value={data.metrics.availability} />
          <Metric
            label="Assortment compliance"
            value={data.metrics.assortmentCompliance}
          />
          <Metric
            label="Facing compliance"
            value={data.metrics.facingCompliance}
          />
          <Metric label="Shelf share" value={data.metrics.shelfShare} />
        </div>
      )}
      <div className="map-shell p-2">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[1.15rem] bg-slate-100">
          <img
            src={assetUrl(data.imageUrl)}
            alt="Shelf scan with product detection boxes"
            className="block aspect-[16/8] w-full object-contain"
          />
          {data.detections.map((d) => (
            <div
              key={d.id}
              title={`${d.product}: ${d.confidence.toFixed(1)}% confidence, ${d.facings} facings`}
              className={`group absolute border-2 ${d.matchStatus === "MATCHED" ? "border-[#c8ef68] bg-pine-900/10" : "border-amber-400 bg-amber-100/20"}`}
              style={{
                left: `${d.bbox.x * 100}%`,
                top: `${d.bbox.y * 100}%`,
                width: `${d.bbox.width * 100}%`,
                height: `${d.bbox.height * 100}%`,
              }}
            >
              <span className="absolute -top-6 left-[-2px] max-w-48 truncate rounded-t bg-[#c8ef68] px-1.5 py-0.5 text-[9px] font-bold text-pine-900 group-hover:max-w-none">
                {d.product} · {d.facings}
              </span>
            </div>
          ))}
        </div>
      </div>
      {data.warnings.length > 0 && (
        <div className="mt-4 rounded-xl bg-amber-50 p-4 text-xs text-amber-800">
          {data.warnings.join(" ")}
        </div>
      )}
      <div className="card mt-7">
        <div className="p-5 pb-2">
          <SectionTitle title="Detected products" />
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Confidence</th>
                <th>Observed facings</th>
                <th>Target</th>
                <th>Match</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.detections.map((d) => (
                <tr key={d.id}>
                  <td className="font-semibold text-ink">{d.product}</td>
                  <td>{d.brand}</td>
                  <td>{d.confidence.toFixed(1)}%</td>
                  <td>{d.facings}</td>
                  <td>{d.targetFacings || "—"}</td>
                  <td>{d.matchStatus.replace("_", " ")}</td>
                  <td>
                    <StateBadge state={d.status} />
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
function Processing({ status }: { status: string }) {
  const index = Math.max(
    0,
    steps.findIndex(([key]) => key === status),
  );
  return (
    <>
      <PageHeader title="Analyzing shelf" />
      <div className="card mx-auto max-w-2xl p-6 md:p-8">
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-pine-50 p-4 ring-1 ring-inset ring-pine-600/10">
          <LoaderCircle className="h-5 w-5 animate-spin text-pine-600" />
          <span className="text-sm font-semibold">
            Processing with the configured shelf analyzer
          </span>
        </div>
        <ol className="space-y-1">
          {steps.map(([key, label], stepIndex) => {
            const done = stepIndex < index;
            const active = stepIndex === index;
            return (
              <li
                key={key}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm ${active ? "bg-pine-50/60" : ""}`}
              >
                <span
                  className={`grid h-7 w-7 place-items-center rounded-full ${done ? "bg-pine-600 text-white" : active ? "bg-pine-100 text-pine-700" : "bg-slate-100 text-slate-400"}`}
                >
                  {done ? (
                    <Check className="h-4 w-4" />
                  ) : active ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Circle className="h-3 w-3" />
                  )}
                </span>
                <span
                  className={
                    active ? "font-semibold text-ink" : "text-slate-500"
                  }
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="card-flat p-5">
      <p className="label">{label}</p>
      <p className="metric-value text-2xl font-semibold tracking-[-.03em]">
        {percent(value)}
      </p>
    </div>
  );
}
