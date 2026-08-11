import type { OpportunityComponents } from "@shelfiq/shared";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
} from "../components/ui";
import { api, assetUrl } from "../lib/api";
import { dateTime } from "../lib/format";

const severityStyle = {
  CRITICAL: "bg-rose-100 text-rose-800",
  HIGH: "bg-orange-100 text-orange-800",
  MEDIUM: "bg-amber-100 text-amber-800",
  LOW: "bg-slate-100 text-slate-700",
} as const;
export function IssueDetailPage() {
  const { id = "" } = useParams();
  const issue = useQuery({
    queryKey: ["issue", id],
    queryFn: () => api.issue(id),
    enabled: Boolean(id),
  });
  if (issue.isLoading) return <LoadingState label="Loading issue history…" />;
  if (issue.error)
    return (
      <ErrorState
        message={issue.error.message}
        retry={() => void issue.refetch()}
      />
    );
  if (!issue.data) return null;
  const data = issue.data;
  const verified = data.events.find(
    (event) => event.type === "VERIFIED_RESOLUTION",
  );
  const afterScan = verified?.scanId
    ? data.evidenceScans.find((scan) => scan.id === verified.scanId)
    : undefined;
  const beforeScan = data.evidenceScans.find(
    (scan) => scan.eventType === "DETECTED" && scan.id !== afterScan?.id,
  );
  return (
    <>
      <Link
        to="/issues"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to issues
      </Link>
      <PageHeader
        eyebrow={`${data.type.replaceAll("_", " ")} · ${data.status}`}
        title={data.product ?? data.category ?? "Shelf execution gap"}
        description={`${data.storeName} · ${data.retailer}`}
        action={
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${severityStyle[data.severity]}`}
          >
            {data.severity}
          </span>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Info
          label="Opportunity"
          value={`${data.opportunity.score} — ${data.opportunity.label}`}
        />
        <Info
          label="Observed"
          value={
            data.observedValue === null
              ? "—"
              : String(Math.round(data.observedValue * 10) / 10)
          }
        />
        <Info
          label="Target"
          value={
            data.targetValue === null
              ? "—"
              : String(Math.round(data.targetValue * 10) / 10)
          }
        />
        <Info label="Occurrences" value={String(data.occurrenceCount)} />
        <Info label="First seen" value={dateTime(data.firstSeenAt)} />
      </div>
      <div className="card mt-7 grid gap-8 p-5 md:p-6 xl:grid-cols-[.7fr_1.3fr]">
        <div>
          <SectionTitle title="Why this priority?" />
          <ul className="space-y-2 text-sm">
            {data.opportunity.reasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <span className="font-bold text-pine-600">+</span>
                {reason}
              </li>
            ))}
          </ul>
        </div>
        <ComponentGrid components={data.opportunity.components} />
      </div>
      {verified && beforeScan && afterScan && (
        <section className="card status-confirmation mt-7 overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <SectionTitle title="Verified shelf improvement" />
          </div>
          <div className="grid lg:grid-cols-[1fr_auto_1fr]">
            <Evidence
              label="Before"
              image={beforeScan.imageUrl}
              value={`${verified.beforeValue ?? data.observedValue ?? 0} / ${data.targetValue ?? "—"} facings`}
              scanId={beforeScan.id}
            />
            <div className="grid place-items-center bg-slate-50 px-4 py-3">
              <ArrowDown className="h-6 w-6 text-pine-600 lg:-rotate-90" />
            </div>
            <Evidence
              label="After"
              image={afterScan.imageUrl}
              value={`${verified.afterValue ?? "—"} / ${data.targetValue ?? "—"} facings`}
              scanId={afterScan.id}
              verified
            />
          </div>
        </section>
      )}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="card p-5 md:p-6">
          <SectionTitle title="Issue timeline" />
          <ol className="space-y-4">
            {[...data.events].reverse().map((event) => (
              <li
                key={event.id}
                className="relative border-l-2 border-pine-100 pl-5"
              >
                <i
                  className={`absolute -left-[5px] top-1 h-2 w-2 rounded-full ${event.type === "VERIFIED_RESOLUTION" ? "bg-emerald-500" : "bg-pine-500"}`}
                />
                <p className="text-sm font-medium">{event.message}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {dateTime(event.createdAt)} ·{" "}
                  {event.type.replaceAll("_", " ")}
                </p>
                {event.scanId && (
                  <Link
                    to={`/scans/${event.scanId}`}
                    className="mt-1 inline-block text-xs font-semibold text-pine-700"
                  >
                    View evidence scan →
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </div>
        <div className="card p-5 md:p-6">
          <SectionTitle title="Evidence scans" />
          <div className="grid gap-3 sm:grid-cols-2">
            {data.evidenceScans.map((scan) => (
              <Link
                to={`/scans/${scan.id}`}
                key={scan.id}
                className="card-flat interactive-card overflow-hidden"
              >
                <img
                  src={assetUrl(scan.imageUrl)}
                  alt="Issue evidence shelf"
                  className="h-32 w-full object-cover"
                />
                <div className="p-3">
                  <p className="text-xs font-semibold">
                    {scan.eventType.replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {dateTime(scan.createdAt)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-600">
            <p>
              <MapPin className="mr-2 inline h-4 w-4 text-pine-600" />
              {data.storeName}, {data.region}
            </p>
            <p>
              <CalendarClock className="mr-2 inline h-4 w-4 text-pine-600" />
              Last seen {dateTime(data.lastSeenAt)}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div
      className={`card-flat p-5 ${label === "Opportunity" ? "bg-pine-900 text-white" : ""}`}
    >
      <p
        className={`label ${label === "Opportunity" ? "text-pine-100/60" : ""}`}
      >
        {label}
      </p>
      <p className="metric-value text-lg font-semibold tracking-[-.02em]">
        {value}
      </p>
    </div>
  );
}
function ComponentGrid({ components }: { components: OpportunityComponents }) {
  const labels: {
    key: keyof OpportunityComponents;
    label: string;
    maximum: number;
  }[] = [
    { key: "severity", label: "Severity", maximum: 30 },
    { key: "persistence", label: "Persistence", maximum: 20 },
    { key: "gap", label: "Target gap", maximum: 20 },
    { key: "storePriority", label: "Store priority", maximum: 15 },
    { key: "productPriority", label: "Product priority", maximum: 10 },
    { key: "recency", label: "Recency", maximum: 5 },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {labels.map((item) => (
        <div
          key={item.key}
          className="rounded-2xl bg-slate-50/90 p-4 ring-1 ring-inset ring-slate-200/60"
        >
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-slate-600">{item.label}</span>
            <strong>
              {components[item.key]} / {item.maximum}
            </strong>
          </div>
          <div className="mt-2.5 h-1.5 rounded bg-slate-200">
            <div
              className="h-1.5 rounded bg-pine-500 transition-[width] duration-300"
              style={{
                width: `${(components[item.key] / item.maximum) * 100}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
function Evidence({
  label,
  image,
  value,
  scanId,
  verified = false,
}: {
  label: string;
  image: string;
  value: string;
  scanId: string;
  verified?: boolean;
}) {
  return (
    <Link
      to={`/scans/${scanId}`}
      className="pressable block p-5 transition hover:bg-slate-50/70"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {verified && (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Verified
          </span>
        )}
      </div>
      <img
        src={assetUrl(image)}
        alt={`${label} shelf evidence`}
        className="h-56 w-full rounded-2xl bg-slate-100 object-cover ring-1 ring-inset ring-black/5"
      />
      <p className="metric-value mt-3 text-xl font-semibold tracking-[-.025em]">
        {value}
      </p>
    </Link>
  );
}
