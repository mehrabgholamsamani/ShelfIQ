import type { ComplianceState } from "@shelfiq/shared";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[.14em] text-pine-600">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[1.85rem] font-semibold leading-[1.08] tracking-[-.035em] text-ink md:text-[2.15rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function StateBadge({ state }: { state: ComplianceState }) {
  const styles = {
    GOOD: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    WARNING: "bg-amber-50 text-amber-700 ring-amber-600/20",
    CRITICAL: "bg-rose-50 text-rose-700 ring-rose-600/20",
  }[state];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${styles}`}
    >
      {state.charAt(0) + state.slice(1).toLowerCase()}
    </span>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="card min-h-52 p-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="grid gap-5 sm:grid-cols-3" aria-hidden>
        {[0, 1, 2].map((item) => (
          <div key={item} className="rounded-2xl bg-slate-50/80 p-5">
            <div className="skeleton-line h-3 w-24" />
            <div className="skeleton-line mt-5 h-8 w-28" />
            <div className="skeleton-line mt-4 h-2 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="card flex min-h-52 flex-col items-center justify-center p-8 text-center">
      <AlertTriangle className="mb-3 h-7 w-7 text-rose-500" aria-hidden />
      <h2 className="text-[1.05rem] font-semibold tracking-[-.015em]">
        We couldn’t load this view
      </h2>
      <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p>
      {retry && (
        <button onClick={retry} className="action-primary mt-4">
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="card flex min-h-44 flex-col items-center justify-center p-8 text-center">
      <h2 className="text-[1.05rem] font-semibold tracking-[-.015em]">
        {title}
      </h2>
      <p className="mt-1 text-sm text-slate-500">{message}</p>
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-5">
      <h2 className="text-[1.05rem] font-semibold tracking-[-.015em] text-ink">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>
      )}
    </div>
  );
}
