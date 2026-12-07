import { useCallback, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BarChart3, Database, Info, LayoutDashboard, LogOut, Map as MapIcon, MapPin, Menu, RotateCcw, X } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { DemoBanner } from "@/components/common/DemoBanner";
import { Footer } from "@/components/common/Footer";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const itemCls = (active) =>
  `flex h-12 items-center gap-3 rounded-xl px-4 text-base font-semibold transition-colors ${active ? "bg-[#07833F] text-white" : "text-emerald-50/90 hover:bg-white/10"}`;
const SPECIAL = ["/admin/map", "/admin/insights", "/admin/master-data"];

function Sidebar({ onNavigate }) {
  const { pathname } = useLocation();
  const dash = !SPECIAL.includes(pathname);
  return (
    <div className="flex h-full flex-col bg-[#053B24] px-3 py-5 text-white">
      <Link to="/admin/new" onClick={onNavigate} data-testid="admin-logo" className="flex items-center gap-3 px-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-[#07833F]"><MapPin className="h-6 w-6" /></span>
        <span className="leading-tight"><span className="block text-xl font-extrabold">SolveNet</span><span className="block text-xs text-emerald-100/80">Operations Portal</span></span>
      </Link>
      <nav className="mt-8 space-y-1.5" data-testid="admin-tabbar">
        <Link to="/admin/new" onClick={onNavigate} data-testid="admin-nav-dashboard" className={itemCls(dash)}><LayoutDashboard className="h-5 w-5" /> Dashboard</Link>
        <NavLink to="/admin/map" onClick={onNavigate} data-testid="admin-tab-map" className={({ isActive }) => itemCls(isActive)}><MapIcon className="h-5 w-5" /> Map View</NavLink>
        <NavLink to="/admin/insights" onClick={onNavigate} data-testid="admin-tab-insights" className={({ isActive }) => itemCls(isActive)}><BarChart3 className="h-5 w-5" /> Insights &amp; Reports</NavLink>
        <NavLink to="/admin/master-data" onClick={onNavigate} data-testid="admin-nav-master-data" className={({ isActive }) => itemCls(isActive)}><Database className="h-5 w-5" /> Master Data</NavLink>
      </nav>
      <Link to="/about" data-testid="menu-about-link" className={`${itemCls(false)} mt-auto`}><Info className="h-5 w-5" /> About</Link>
    </div>
  );
}

function ResetDemo({ onConfirm }) {
  const [typed, setTyped] = useState("");
  return (
    <AlertDialog onOpenChange={() => setTyped("")}>
      <AlertDialogTrigger asChild>
        <button data-testid="admin-reset-demo-button" className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#0F172A] hover:bg-[#E7F7EA]">
          <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">Reset demo</span>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent data-testid="reset-demo-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
          <AlertDialogDescription>Permanently deletes everything created since the demo was loaded (new tickets, reports, photos, votes, notifications, audit entries, routing mismatches and any accounts registered later), then restores the 15 seeded tickets, workers and demo accounts exactly.</AlertDialogDescription>
        </AlertDialogHeader>
        <label className="block text-sm font-semibold text-slate-800">Type RESET to confirm
          <input data-testid="reset-demo-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off"
            className="mt-1 h-12 w-full rounded-xl border border-slate-300 px-3 text-base focus:border-[#07833F] focus:outline-none focus:ring-2 focus:ring-[#07833F]/25" />
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="reset-demo-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction data-testid="reset-demo-confirm" disabled={typed !== "RESET"} onClick={onConfirm} className="disabled:opacity-50">Reset demo</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function AdminShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [version, setVersion] = useState(0);
  const [demoOn, setDemoOn] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const sc = user.adminScope;
  const wardLabel = sc === "all" ? "All wards" : sc.ward;
  const dept = sc === "all" ? "All Departments" : sc.department;

  const reset = useCallback(async () => {
    try {
      const r = await api.post("/demo/reset");
      toast.success(`Demo reset: ${r.data.restored.tickets} seeded tickets restored`);
      setVersion((v) => v + 1);
    } catch (e) {
      if (e?.response?.status === 403) setDemoOn(false);
      toast.error(errMsg(e, "Could not reset demo."));
    }
  }, []);

  return (
    <div className="theme-green min-h-screen bg-[#F3FAF6]" data-testid="admin-shell">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block" data-testid="admin-sidebar"><Sidebar /></aside>
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" data-testid="admin-drawer">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">
            <button type="button" aria-label="Close menu" data-testid="admin-drawer-close" onClick={() => setDrawer(false)} className="absolute right-2 top-2 z-10 grid h-12 w-12 place-items-center text-white"><X className="h-6 w-6" /></button>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <DemoBanner />
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" aria-label="Open menu" data-testid="admin-menu-toggle" onClick={() => setDrawer(true)} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-slate-200 lg:hidden"><Menu className="h-5 w-5" /></button>
            <span data-testid="admin-scope-chip" className="inline-flex h-10 min-w-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#0F172A]"><MapPin className="h-4 w-4 shrink-0 text-[#07833F]" /> <span className="truncate">{wardLabel}</span></span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {demoOn && <ResetDemo onConfirm={reset} />}
            <span data-testid="admin-dept-chip" className="hidden h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:inline-flex">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#07833F] text-sm font-bold text-white">{dept.charAt(0)}</span>
              <span className="leading-tight"><span className="block text-sm font-bold text-[#0F172A]">{dept}</span><span className="block text-xs text-[#475569]">Operations Role</span></span>
            </span>
            <button data-testid="logout-button" onClick={() => { logout(); nav("/"); }} className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#0F172A] hover:bg-[#E7F7EA]">
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><Outlet context={{ version }} /></main>
        <Footer />
      </div>
    </div>
  );
}
