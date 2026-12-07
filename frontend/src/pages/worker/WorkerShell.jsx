import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { Bell, ClipboardList, MapPin, User } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { DemoBanner } from "@/components/common/DemoBanner";
import { useT } from "@/lib/i18n";

const tabCls = ({ isActive }) =>
  `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold transition-colors ${isActive ? "bg-[#E7F7EA] text-[#066932]" : "text-slate-600"}`;

export default function WorkerShell() {
  const { user } = useAuth();
  const { t } = useT();
  const loc = useLocation();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    api.get("/notifications").then((r) => setUnread(r.data.unread)).catch(() => {});
  }, [loc.pathname]);
  const initial = (user.name || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="theme-green mx-auto min-h-screen max-w-[600px] bg-[#F3FAF6] pb-[calc(88px+env(safe-area-inset-bottom))] sm:border-x sm:border-slate-200" data-testid="worker-shell">
      <DemoBanner />
      <header className="sticky top-0 z-40 flex items-center justify-between rounded-b-3xl bg-[#0B5D2E] px-4 py-3 text-white">
        <Link to="/worker" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#0B5D2E]"><MapPin className="h-5 w-5" /></span>
          <span className="leading-tight"><span className="block text-xl font-extrabold">SolveNet</span><span className="block text-xs text-emerald-100">{t("wk.app")}</span></span>
        </Link>
        <span className="flex items-center gap-2">
          <Link to="/worker/notifications" data-testid="worker-bell" aria-label={t("wk.alerts")} className="relative grid h-12 w-12 place-items-center rounded-full hover:bg-white/10">
            <Bell className="h-6 w-6" />
            {unread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-red-500" />}
          </Link>
          <Link to="/worker/profile" data-testid="worker-avatar" aria-label={t("wk.profile")} className="grid h-10 w-10 place-items-center rounded-full bg-white text-lg font-bold text-[#0B5D2E]">{initial}</Link>
        </span>
      </header>
      <main className="px-4 pb-6 pt-4"><Outlet /></main>
      <nav data-testid="worker-tabbar" className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-[600px] -translate-x-1/2 gap-1 rounded-t-3xl border-t border-slate-200 bg-white px-3 pb-[calc(8px+env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <NavLink to="/worker" end data-testid="worker-tab-tasks" className={tabCls}><ClipboardList className="h-6 w-6" /> {t("wk.tasks")}</NavLink>
        <NavLink to="/worker/notifications" data-testid="worker-tab-alerts" className={tabCls}>
          <Bell className="h-6 w-6" /> {t("wk.alerts")}
          {unread > 0 && <span data-testid="worker-unread-count" className="absolute right-[22%] top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>}
        </NavLink>
        <NavLink to="/worker/profile" data-testid="worker-tab-profile" className={tabCls}><User className="h-6 w-6" /> {t("wk.profile")}</NavLink>
      </nav>
    </div>
  );
}
