import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Bell, ClipboardList, LogOut } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common/ui-bits";
import { DemoBanner } from "@/components/common/DemoBanner";
import { Footer } from "@/components/common/Footer";

const tabCls = ({ isActive }) =>
  `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${isActive ? "text-[#1D4ED8]" : "text-slate-500"}`;

export default function WorkerShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    api.get("/notifications").then((r) => setUnread(r.data.unread)).catch(() => {});
  }, [loc.pathname]);

  return (
    <div className="mx-auto min-h-screen max-w-md border-x border-[#E2E8F0] bg-[#F8FAFC] pb-24" data-testid="worker-shell">
      <DemoBanner />
      <header className="sticky top-0 z-40 bg-[#1D4ED8] px-4 py-3 text-white">
        <div className="flex items-center justify-between"><Logo light /><Link to="/about" data-testid="menu-about-link" className="inline-flex min-h-[48px] items-center px-2 text-xs font-semibold underline underline-offset-4">About</Link></div>
        <p data-testid="worker-name" className="mt-1 text-sm opacity-90">{user.name} · Field worker</p>
      </header>
      <main className="px-4 py-5"><Outlet /></main>
      <Footer />
      <nav data-testid="worker-tabbar" className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 border-t border-[#E2E8F0] bg-white">
        <NavLink to="/worker" end data-testid="worker-tab-tasks" className={tabCls}><ClipboardList className="h-5 w-5" /> Tasks</NavLink>
        <NavLink to="/worker/notifications" data-testid="worker-tab-alerts" className={tabCls}>
          <Bell className="h-5 w-5" /> Alerts
          {unread > 0 && <span data-testid="worker-unread-count" className="absolute right-[26%] top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>}
        </NavLink>
        <button type="button" data-testid="logout-button" onClick={() => { logout(); nav("/"); }} className={tabCls({ isActive: false })}><LogOut className="h-5 w-5" /> Log out</button>
      </nav>
    </div>
  );
}
