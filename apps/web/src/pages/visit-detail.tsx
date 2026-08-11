import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Image as ImageIcon } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
} from "../components/ui";
import { api, assetUrl } from "../lib/api";
import { dateTime, percent } from "../lib/format";

export function VisitDetailPage() {
  const { id = "" } = useParams();
  const visit = useQuery({
    queryKey: ["visit", id],
    queryFn: () => api.visit(id),
    enabled: Boolean(id),
  });
  if (visit.isLoading) return <LoadingState label="Loading visit…" />;
  if (visit.error)
    return (
      <ErrorState
        message={visit.error.message}
        retry={() => void visit.refetch()}
      />
    );
  if (!visit.data) return null;
  const data = visit.data;
  return (
    <>
      <Link
        to={`/stores/${data.storeId}`}
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-pine-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to store
      </Link>
      <PageHeader
        eyebrow="Shelf audit"
        title={data.storeName}
        description={`Visited ${dateTime(data.visitedAt)}`}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric label="Status" value={data.status.replace("_", " ")} />
        <Metric label="Shelf images" value={String(data.imageCount)} />
        <Metric label="Scan score" value={percent(data.compliance)} />
      </div>
      {data.notes && (
        <div className="card-flat mt-7 p-5">
          <p className="label">Field notes</p>
          <p className="text-sm">{data.notes}</p>
        </div>
      )}
      <div className="mt-7">
        <SectionTitle title="Shelf scans" />
        <div className="grid gap-5 lg:grid-cols-2">
          {data.scans.map((scan) => (
            <Link
              key={scan.id}
              to={`/scans/${scan.id}`}
              className="card interactive-card group overflow-hidden"
            >
              <div className="relative h-52 overflow-hidden bg-slate-100">
                <img
                  src={assetUrl(scan.imageUrl)}
                  alt="Illustrated beverage shelf captured during visit"
                  className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                />
                <span className="glass-panel absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {scan.processingStatus.toLowerCase()}
                </span>
              </div>
              <div className="flex items-center justify-between p-4">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ImageIcon className="h-4 w-4 text-pine-600" />
                  Shelf image
                </span>
                <span className="text-xs text-slate-500">
                  {scan.detectionCount} products detected →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-flat p-5">
      <p className="label">{label}</p>
      <p className="metric-value text-xl font-semibold tracking-[-.025em]">
        {value}
      </p>
    </div>
  );
}
