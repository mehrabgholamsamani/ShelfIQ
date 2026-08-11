import type {
  OpportunityComponents,
  RouteOptimizationInput,
  RouteOptimizationResult,
  SmartRouteStop,
} from "@shelfiq/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Flag,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Save,
  SkipForward,
  Sparkles,
  Store,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { SmartRouteMap } from "../components/smart-route-map";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
} from "../components/ui";
import { api } from "../lib/api";

const tampere = {
  latitude: 61.4978,
  longitude: 23.761,
  label: "Tampere city centre",
};
const initial: RouteOptimizationInput = {
  startingLatitude: tampere.latitude,
  startingLongitude: tampere.longitude,
  startingLabel: tampere.label,
  availableMinutes: 180,
  maxStores: 3,
  minimumOpportunityScore: 45,
};
export function SmartRoutePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<RouteOptimizationInput>(initial);
  const [preview, setPreview] = useState<RouteOptimizationResult>();
  const [selected, setSelected] = useState<string | null>(null);
  const [customStart, setCustomStart] = useState(false);
  const summary = useQuery({
    queryKey: ["opportunity-summary"],
    queryFn: api.opportunitySummary,
  });
  const regions = useQuery({ queryKey: ["regions"], queryFn: api.regions });
  const saved = useQuery({
    queryKey: ["route", id],
    queryFn: () => api.route(id!),
    enabled: Boolean(id),
  });
  const route = saved.data ?? preview;
  const optimize = useMutation({
    mutationFn: api.optimizeRoute,
    onSuccess: (data) => {
      setPreview(data);
      setSelected(data.stops[0]?.storeId ?? null);
    },
  });
  const save = useMutation({
    mutationFn: api.createRoute,
    onSuccess: (data) => void navigate(`/routes/${data.routeId}`),
  });
  const lifecycle = useMutation({
    mutationFn: ({
      routeId,
      action,
    }: {
      routeId: string;
      action: "START" | "COMPLETE" | "CANCEL";
    }) => api.updateRoute(routeId, { action }),
    onSuccess: (data) => {
      queryClient.setQueryData(["route", data.routeId], data);
      void queryClient.invalidateQueries({ queryKey: ["opportunity-summary"] });
    },
  });
  const update = (
    key: keyof RouteOptimizationInput,
    value: string | number | undefined,
  ) => setConfig((current) => ({ ...current, [key]: value }));
  if (saved.isLoading) return <LoadingState label="Loading Smart Route…" />;
  if (saved.error)
    return (
      <ErrorState
        message={saved.error.message}
        retry={() => void saved.refetch()}
      />
    );
  const activeStop =
    route?.stops.find((stop) => (stop.id ?? stop.storeId) === selected) ??
    route?.stops[0];
  return (
    <>
      <PageHeader
        title="Smart Route"
        action={
          route?.routeId ? (
            <span className="rounded-full bg-pine-50 px-3 py-2 text-[11px] font-semibold tracking-wide text-pine-700 ring-1 ring-inset ring-pine-600/10">
              {route.status}
            </span>
          ) : undefined
        }
      />
      <div className="mb-7 grid gap-4 sm:grid-cols-3">
        <Hero
          icon={Store}
          label="Stores monitored"
          value={summary.data?.monitoredStores ?? "—"}
        />
        <Hero
          icon={AlertTriangle}
          label="Open issues"
          value={summary.data?.openIssues ?? "—"}
        />
        <Hero
          icon={Sparkles}
          label="High-priority stores"
          value={summary.data?.highPriorityStores ?? "—"}
        />
      </div>
      {!id && (
        <form
          className="card-flat mb-7 p-5 md:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            optimize.mutate(config);
          }}
        >
          <div className="mb-4 flex items-center justify-between">
            <SectionTitle title="Plan today’s field time" />
            <RouteIcon className="h-6 w-6 text-pine-600" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <label>
              <span className="label">Starting point</span>
              <select
                className="control"
                value={customStart ? "custom" : "tampere"}
                onChange={(e) => {
                  const custom = e.target.value === "custom";
                  setCustomStart(custom);
                  if (!custom)
                    setConfig((current) => ({
                      ...current,
                      startingLatitude: tampere.latitude,
                      startingLongitude: tampere.longitude,
                      startingLabel: tampere.label,
                    }));
                }}
              >
                <option value="tampere">Tampere city centre</option>
                <option value="custom">Custom coordinates</option>
              </select>
            </label>
            {customStart && (
              <>
                <label>
                  <span className="label">Latitude</span>
                  <input
                    className="control"
                    type="number"
                    step="0.000001"
                    value={config.startingLatitude}
                    onChange={(e) =>
                      update("startingLatitude", Number(e.target.value))
                    }
                  />
                </label>
                <label>
                  <span className="label">Longitude</span>
                  <input
                    className="control"
                    type="number"
                    step="0.000001"
                    value={config.startingLongitude}
                    onChange={(e) =>
                      update("startingLongitude", Number(e.target.value))
                    }
                  />
                </label>
              </>
            )}
            <label>
              <span className="label">Available time</span>
              <select
                className="control"
                value={config.availableMinutes}
                onChange={(e) =>
                  update("availableMinutes", Number(e.target.value))
                }
              >
                <option value={120}>2 hours</option>
                <option value={180}>3 hours</option>
                <option value={240}>4 hours</option>
                <option value={360}>6 hours</option>
              </select>
            </label>
            <label>
              <span className="label">Maximum stores</span>
              <input
                className="control"
                type="number"
                min="1"
                max="10"
                value={config.maxStores}
                onChange={(e) => update("maxStores", Number(e.target.value))}
              />
            </label>
            <label>
              <span className="label">Region</span>
              <select
                className="control"
                value={config.region ?? ""}
                onChange={(e) => update("region", e.target.value || undefined)}
              >
                <option value="">All regions</option>
                {regions.data?.map((region) => (
                  <option key={region}>{region}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Minimum score</span>
              <input
                className="control"
                type="number"
                min="0"
                max="100"
                value={config.minimumOpportunityScore ?? 0}
                onChange={(e) =>
                  update("minimumOpportunityScore", Number(e.target.value))
                }
              />
            </label>
          </div>
          <button
            disabled={optimize.isPending}
            className="action-primary mt-5 px-5"
          >
            <Navigation className="h-4 w-4" />
            {optimize.isPending ? "Optimizing…" : "Optimize my day"}
          </button>
          {optimize.error && (
            <p role="alert" className="mt-3 text-sm text-rose-700">
              {optimize.error.message}
            </p>
          )}
        </form>
      )}
      {!route ? (
        <EmptyState
          title="Your optimized day will appear here"
          message="Choose a starting point and field-time constraints, then optimize the route."
        />
      ) : !route.stops.length ? (
        <EmptyState
          title="No stores fit this plan"
          message="Increase available time, lower the minimum score, or broaden the region."
        />
      ) : (
        <>
          <RouteSummary route={route} />
          <div className="mt-7 grid gap-6 xl:grid-cols-[1.4fr_.6fr]">
            <div className="map-shell p-1.5">
              <SmartRouteMap
                route={route}
                selectedStopId={selected}
                onSelect={setSelected}
              />
            </div>
            <div className="space-y-3 xl:max-h-[628px] xl:overflow-y-auto xl:pr-1">
              {route.stops.map((stop) => (
                <button
                  type="button"
                  onClick={() => setSelected(stop.id ?? stop.storeId)}
                  key={stop.storeId}
                  aria-pressed={(stop.id ?? stop.storeId) === selected}
                  className="route-stop-card card-flat interactive-card w-full p-4 text-left"
                >
                  <div className="flex gap-3">
                    <span className="numeric grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pine-900 text-sm font-semibold text-white shadow-sm">
                      {stop.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2">
                        <p className="truncate text-sm font-semibold">
                          {stop.storeName}
                        </p>
                        <span className="numeric text-xs font-semibold text-pine-700">
                          {stop.opportunityScore}/100
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {stop.issues.length} issues · {stop.travelMinutes} min
                        travel · {stop.status}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
          {activeStop && (
            <StopDetail
              stop={activeStop}
              route={route}
              onRouteChange={(data) => {
                queryClient.setQueryData(["route", data.routeId], data);
              }}
            />
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {!route.routeId && (
              <button
                onClick={() => save.mutate(config)}
                disabled={save.isPending}
                className="action-primary bg-pine-900 px-5 hover:bg-pine-900"
              >
                <Save className="h-4 w-4" />
                {save.isPending ? "Saving…" : "Save route"}
              </button>
            )}
            {route.routeId && route.status === "PLANNED" && (
              <button
                onClick={() =>
                  lifecycle.mutate({ routeId: route.routeId!, action: "START" })
                }
                className="action-primary px-5"
              >
                <Flag className="h-4 w-4" />
                Start route
              </button>
            )}
            {route.routeId &&
              route.status === "ACTIVE" &&
              route.stops.every((stop) =>
                ["COMPLETED", "SKIPPED"].includes(stop.status),
              ) && (
                <button
                  onClick={() =>
                    lifecycle.mutate({
                      routeId: route.routeId!,
                      action: "COMPLETE",
                    })
                  }
                  className="action-primary px-5"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete route
                </button>
              )}
          </div>
        </>
      )}
    </>
  );
}
function Hero({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Store;
  label: string;
  value: number | string;
}) {
  return (
    <article className="card-flat flex items-center gap-4 p-5">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-pine-50 text-pine-700 ring-1 ring-inset ring-pine-600/10">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="metric-value text-2xl font-semibold tracking-[-.03em]">
          {value}
        </p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </article>
  );
}
export function RouteSummary({ route }: { route: RouteOptimizationResult }) {
  return (
    <div className="card-flat grid gap-5 p-5 sm:grid-cols-2 md:p-6 xl:grid-cols-5 xl:divide-x xl:divide-slate-200/70">
      <Summary label="Stores" value={String(route.stops.length)} />
      <Summary
        label="Important issues"
        value={String(
          route.stops.reduce((sum, stop) => sum + stop.issues.length, 0),
        )}
      />
      <Summary
        label="Distance"
        value={`${route.totalDistanceKm.toFixed(1)} km`}
      />
      <Summary
        label="Estimated day"
        value={`~${Math.floor(route.estimatedDurationMinutes / 60)}h ${route.estimatedDurationMinutes % 60}m`}
      />
      <Summary
        label="Opportunity addressed"
        value={route.opportunityAddressed.toFixed(0)}
      />
    </div>
  );
}
function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="xl:px-4 xl:first:pl-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="metric-value mt-1 text-xl font-semibold tracking-[-.025em]">
        {value}
      </p>
    </div>
  );
}
function StopDetail({
  stop,
  route,
  onRouteChange,
}: {
  stop: SmartRouteStop;
  route: RouteOptimizationResult;
  onRouteChange: (route: RouteOptimizationResult) => void;
}) {
  const queryClient = useQueryClient();
  const [image, setImage] = useState<File>();
  const [scanId, setScanId] = useState(stop.verificationScanId);
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: api.categories,
  });
  const categoryId = categories.data?.find(
    (category) => category.name === "Energy Drinks",
  )?.id;
  const status = useQuery({
    queryKey: ["verification-status", scanId],
    queryFn: () => api.scanStatus(scanId!),
    enabled: Boolean(scanId),
    refetchInterval: (query) =>
      query.state.data &&
      ["COMPLETED", "FAILED"].includes(query.state.data.status)
        ? false
        : 1000,
  });
  const action = useMutation({
    mutationFn: (input: {
      status: "ARRIVED" | "COMPLETED" | "SKIPPED";
      verificationScanId?: string;
    }) => api.updateRouteStop(route.routeId!, stop.id!, input),
    onSuccess: (data) => {
      onRouteChange(data);
      void queryClient.invalidateQueries({ queryKey: ["opportunity-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["issues"] });
    },
  });
  const upload = useMutation({
    mutationFn: () =>
      api.createScan({
        storeId: stop.storeId,
        categoryId: categoryId!,
        image: image!,
        routeStopId: stop.id!,
      }),
    onSuccess: (data) => setScanId(data.scanId),
  });
  const canAct = Boolean(route.routeId && route.status === "ACTIVE" && stop.id);
  return (
    <section className="card mt-7 overflow-hidden">
      <div className="grid xl:grid-cols-[.75fr_1.25fr]">
        <div className="bg-pine-900 p-6 text-white">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-pine-100/60">
            Why you’re going here
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-.03em]">
            {stop.storeName}
          </h2>
          <p className="mt-1 text-sm text-pine-100/70">{stop.address}</p>
          <div className="mt-5 flex items-end gap-2">
            <strong className="metric-value text-5xl font-semibold tracking-[-.055em]">
              {stop.opportunityScore}
            </strong>
            <span className="pb-1 text-sm text-pine-100/60">
              /100 opportunity
            </span>
          </div>
          <ul className="mt-5 space-y-2 text-sm">
            {stop.selectionReasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#c8ef68]" />
                {reason}
              </li>
            ))}
          </ul>
        </div>
        <div className="p-6">
          <SectionTitle
            title="Issues to inspect"
            subtitle={`${stop.travelMinutes} minutes travel · ${stop.serviceMinutes} minutes planned in store`}
          />
          <div className="grid gap-3 md:grid-cols-2">
            {stop.issues.map((issue) => (
              <Link
                to={`/issues/${issue.id}`}
                key={issue.id}
                className="card-flat interactive-card p-4"
              >
                <div className="flex justify-between gap-3">
                  <span className="text-xs font-bold text-rose-700">
                    {issue.severity}
                  </span>
                  <span className="text-xs font-bold">
                    {issue.opportunity.score}
                  </span>
                </div>
                <p className="mt-2 font-semibold">
                  {issue.product ?? issue.category}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {issue.type.replaceAll("_", " ")} · {issue.observedValue ?? 0}{" "}
                  / {issue.targetValue ?? "—"}
                </p>
                <ScoreBars components={issue.opportunity.components} />
              </Link>
            ))}
          </div>
          {canAct && (
            <div className="field-actions mt-6 border-t border-slate-100 p-4 pt-5 md:-mx-1 md:px-1 md:pb-0">
              <h3 className="font-semibold">Field mode</h3>
              {stop.status === "PENDING" && (
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    onClick={() => action.mutate({ status: "ARRIVED" })}
                    className="action-primary"
                  >
                    <MapPin className="h-4 w-4" />
                    Arrived
                  </button>
                  <button
                    onClick={() => action.mutate({ status: "SKIPPED" })}
                    className="action-secondary"
                  >
                    <SkipForward className="h-4 w-4" />
                    Skip
                  </button>
                </div>
              )}
              {stop.status === "ARRIVED" && (
                <div className="mt-4">
                  <ul className="mb-4 space-y-2.5 text-sm text-slate-600">
                    <li className="flex items-center gap-2.5">
                      <span className="h-4 w-4 rounded border border-slate-300 bg-white" />
                      Verify affected product availability
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="h-4 w-4 rounded border border-slate-300 bg-white" />
                      Restore target facings
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="h-4 w-4 rounded border border-slate-300 bg-white" />
                      Take verification shelf photo
                    </li>
                  </ul>
                  {!scanId ? (
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        aria-label="Verification shelf image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => setImage(event.target.files?.[0])}
                        className="control h-11 py-2"
                      />
                      <button
                        disabled={!image || !categoryId || upload.isPending}
                        onClick={() => upload.mutate()}
                        className="action-primary whitespace-nowrap"
                      >
                        <Camera className="h-4 w-4" />
                        {upload.isPending ? "Uploading…" : "Verify shelf"}
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-slate-50 p-4 text-sm ring-1 ring-inset ring-slate-200/60">
                      <p className="font-semibold">
                        Verification scan: {status.data?.status ?? "QUEUED"}
                      </p>
                      {status.data?.status === "COMPLETED" && (
                        <div className="mt-3 flex flex-wrap gap-3">
                          <Link
                            className="font-semibold text-pine-700"
                            to={`/scans/${scanId}`}
                          >
                            View verified scan →
                          </Link>
                          <button
                            onClick={() =>
                              action.mutate({
                                status: "COMPLETED",
                                verificationScanId: scanId,
                              })
                            }
                            className="action-primary"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Complete visit
                          </button>
                        </div>
                      )}
                      {status.data?.status === "FAILED" && (
                        <p className="mt-2 text-rose-700">
                          {status.data.error}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              {stop.status === "COMPLETED" && (
                <p className="status-confirmation mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  Visit completed with verification evidence.
                </p>
              )}
              {stop.status === "SKIPPED" && (
                <p className="mt-3 text-sm text-slate-500">
                  This stop was skipped.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
function ScoreBars({ components }: { components: OpportunityComponents }) {
  const rows = useMemo(() => Object.entries(components), [components]);
  return (
    <div className="mt-3 space-y-1">
      {rows.map(([name, value]) => (
        <div className="flex items-center gap-2 text-[10px]" key={name}>
          <span className="w-20 capitalize text-slate-400">
            {name.replace(/([A-Z])/g, " $1")}
          </span>
          <span className="h-1.5 flex-1 rounded bg-slate-100">
            <i
              className="block h-full rounded bg-pine-500"
              style={{ width: `${Math.min(100, (Number(value) / 30) * 100)}%` }}
            />
          </span>
          <strong className="w-5 text-right">{value}</strong>
        </div>
      ))}
    </div>
  );
}
