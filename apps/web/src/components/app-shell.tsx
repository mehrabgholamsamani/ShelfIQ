import {
  AlertTriangle,
  BarChart3,
  Box,
  Camera,
  Menu,
  Route,
  Store,
  X,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";

const navigation = [
  { to: "/", label: "Overview", icon: BarChart3 },
  { to: "/analyze", label: "Analyze Shelf", icon: Camera },
  { to: "/stores", label: "Stores", icon: Store },
  { to: "/products", label: "Products", icon: Box },
  { to: "/issues", label: "Issues", icon: AlertTriangle },
  { to: "/smart-route", label: "Smart Route", icon: Route },
];
export function AppShell() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#f5f7f5]">
      <aside
        className={`app-sidebar fixed inset-y-0 left-0 z-[1001] w-64 transform px-4 py-6 text-white transition-transform duration-300 ease-out md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-2">
          <NavLink
            to="/"
            className="brand-wordmark px-1 py-1 text-[1.7rem] text-white"
            onClick={() => setOpen(false)}
          >
            Shelf<span className="text-[#c8ef68]">IQ</span>
          </NavLink>
          <button
            className="grid h-11 w-11 place-items-center rounded-full text-pine-100/70 transition hover:bg-white/10 hover:text-white md:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X />
          </button>
        </div>
        <nav className="mt-12 space-y-1" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `pressable relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition duration-150 ${isActive ? "bg-white/[.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.08)]" : "text-pine-100/65 hover:bg-white/[.06] hover:text-white"}`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="md:pl-64">
        <header className="floating-toolbar sticky top-0 z-[1000] flex h-16 items-center justify-between px-4 md:px-8">
          <button
            onClick={() => setOpen(true)}
            className="grid h-11 w-11 place-items-center rounded-full transition hover:bg-slate-100 md:hidden"
            aria-label="Open navigation"
          >
            <Menu />
          </button>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <strong className="block text-xs">Aino Lehtinen</strong>
              <small className="text-[11px] text-slate-500">
                Category manager
              </small>
            </span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-pine-100 text-xs font-bold text-pine-700 ring-1 ring-inset ring-pine-600/10">
              AL
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-[1540px] p-4 pb-12 md:p-8 md:pb-16">
          <Outlet />
        </main>
      </div>
      {open && (
        <button
          className="fixed inset-0 z-[1000] bg-black/30 backdrop-blur-[2px] md:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close navigation overlay"
        />
      )}
    </div>
  );
}
