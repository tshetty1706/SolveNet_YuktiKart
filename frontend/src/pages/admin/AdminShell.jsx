import { useCallback, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { BarChart3, LogOut, Map as MapIcon, RotateCcw } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common/ui-bits";
import { DemoBanner } from "@/components/common/DemoBanner";
import { Footer } from "@/components/common/Footer";
import { TAB_DEFS } from "@/lib/civic";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const tabCls = ({ isActive }) =>
  `inline-flex h-14 shrink-0 items-center gap-2 border-b-4 px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
    isActive ? "border-blue-700 bg-blue-50 text-blue-800" : "border-transparent text-slate-600 hover:bg-slate-50"
  }`;

export default function AdminShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [version, setVersion] = useState(0);
  const [demoOn, setDemoOn] = useState(true);
  const sc = user.adminScope;
  const scopeLabel = sc === "all" ? "All wards · All departments" : `${sc.department} · ${sc.ward}`;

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
    <div className="min-h-screen bg-[#F8FAFC]" data-testid="admin-shell">
      <DemoBanner />
      <header className="bg-[#1D4ED8] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Logo light />
            <span data-testid="admin-scope-chip" className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{scopeLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            {demoOn && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button data-testid="admin-reset-demo-button" className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/40 px-3 text-sm font-semibold hover:bg-white/10">
                    <RotateCcw className="h-4 w-4" /> Reset demo
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent data-testid="reset-demo-dialog">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
                    <AlertDialogDescription>Permanently deletes everything created since the demo was loaded (new tickets, reports, photos, votes, notifications, audit entries, routing mismatches and any accounts registered later), then restores the 15 seeded tickets, workers and demo accounts exactly.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel data-testid="reset-demo-cancel">Cancel</AlertDialogCancel>
                    <AlertDialogAction data-testid="reset-demo-confirm" onClick={reset}>Reset demo</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Link to="/about" data-testid="menu-about-link" className="inline-flex h-12 items-center rounded-lg px-3 text-sm font-semibold hover:bg-white/10">About</Link>
            <button data-testid="logout-button" onClick={() => { logout(); nav("/"); }} className="inline-flex h-12 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-white/10">
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </div>
      </header>
      <nav className="sticky top-0 z-30 border-b border-slate-200 bg-white" data-testid="admin-tabbar">
        <div className="mx-auto flex max-w-7xl overflow-x-auto px-2 sm:px-4">
          {TAB_DEFS.map((t) => (
            <NavLink key={t.key} to={`/admin/${t.key}`} data-testid={`admin-tab-${t.key}`} className={tabCls}>{t.label}</NavLink>
          ))}
          <NavLink to="/admin/map" data-testid="admin-tab-map" className={tabCls}><MapIcon className="h-4 w-4" /> Map</NavLink>
          <NavLink to="/admin/insights" data-testid="admin-tab-insights" className={tabCls}><BarChart3 className="h-4 w-4" /> Insights</NavLink>
        </div>
      </nav>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><Outlet context={{ version }} /></main>
      <Footer />
    </div>
  );
}
