import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { AppShell } from "./components/app-shell";
import { LoadingState } from "./components/ui";

const OverviewPage = lazy(() =>
  import("./pages/overview").then((module) => ({
    default: module.OverviewPage,
  })),
);
const ProductsPage = lazy(() =>
  import("./pages/products").then((module) => ({
    default: module.ProductsPage,
  })),
);
const ScanDetailPage = lazy(() =>
  import("./pages/scan-detail").then((module) => ({
    default: module.ScanDetailPage,
  })),
);
const StoreDetailPage = lazy(() =>
  import("./pages/store-detail").then((module) => ({
    default: module.StoreDetailPage,
  })),
);
const StoresPage = lazy(() =>
  import("./pages/stores").then((module) => ({ default: module.StoresPage })),
);
const VisitDetailPage = lazy(() =>
  import("./pages/visit-detail").then((module) => ({
    default: module.VisitDetailPage,
  })),
);
const AnalyzePage = lazy(() =>
  import("./pages/analyze").then((module) => ({ default: module.AnalyzePage })),
);
const IssuesPage = lazy(() =>
  import("./pages/issues").then((module) => ({ default: module.IssuesPage })),
);
const IssueDetailPage = lazy(() =>
  import("./pages/issue-detail").then((module) => ({
    default: module.IssueDetailPage,
  })),
);
const SmartRoutePage = lazy(() =>
  import("./pages/smart-route").then((module) => ({
    default: module.SmartRoutePage,
  })),
);

export function App() {
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<OverviewPage />} />
          <Route path="analyze" element={<AnalyzePage />} />
          <Route path="stores" element={<StoresPage />} />
          <Route path="stores/:id" element={<StoreDetailPage />} />
          <Route path="visits/:id" element={<VisitDetailPage />} />
          <Route path="scans/:id" element={<ScanDetailPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="issues" element={<IssuesPage />} />
          <Route path="issues/:id" element={<IssueDetailPage />} />
          <Route path="smart-route" element={<SmartRoutePage />} />
          <Route path="routes/:id" element={<SmartRoutePage />} />
          <Route
            path="*"
            element={
              <div className="card p-10 text-center">
                <h1 className="text-2xl font-bold">Page not found</h1>
                <p className="mt-2 text-sm text-slate-500">
                  The ShelfIQ view you requested does not exist.
                </p>
              </div>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
