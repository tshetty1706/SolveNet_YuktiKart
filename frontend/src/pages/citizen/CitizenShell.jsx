import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, ClipboardList, Home, Info, PlusCircle, User } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common/ui-bits";
import { DemoBanner } from "@/components/common/DemoBanner";
import { Footer } from "@/components/common/Footer";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";

const tabCls = ({ isActive }) =>
  `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors ${isActive ? "text-[#1D4ED8]" : "text-slate-500"}`;

export default function CitizenShell() {
  const { user } = useAuth();
  const { t } = useT();
  const loc = useLocation();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api.get("/notifications").then((r) => setUnread(r.data.unread)).catch(() => {});
  }, [loc.pathname]);

  return (
    <div className="mx-auto min-h-screen max-w-md border-x border-[#E2E8F0] bg-[#F8FAFC] pb-24" data-testid="citizen-shell">
      <DemoBanner />
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[#E2E8F0] bg-white/95 px-4 py-3 backdrop-blur-md">
        <Logo />
        <span className="flex items-center gap-1">
          <LanguageSwitcher />
          <Link to="/about" data-testid="menu-about-link" aria-label={t("nav.about")} className="grid h-12 w-12 place-items-center rounded-lg text-[#1D4ED8] hover:bg-blue-50"><Info className="h-5 w-5" /></Link>
        </span>
        {user?.ward && <span data-testid="citizen-ward-chip" className="sr-only">{user.ward}</span>}
      </header>
      <main className="px-4 py-5"><Outlet /></main>
      <Footer />
      <nav data-testid="citizen-tabbar" className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 border-t border-[#E2E8F0] bg-white">
        <NavLink to="/citizen" end data-testid="citizen-tab-home" className={tabCls}><Home className="h-5 w-5" /> {t("tab.home")}</NavLink>
        <NavLink to="/citizen/report" data-testid="citizen-tab-report" className={tabCls}><PlusCircle className="h-5 w-5" /> {t("tab.report")}</NavLink>
        <NavLink to="/citizen/track" data-testid="citizen-tab-track" className={tabCls}><ClipboardList className="h-5 w-5" /> {t("tab.track")}</NavLink>
        <NavLink to="/citizen/notifications" data-testid="citizen-notification-bell" aria-label={t("tab.alerts")} className={tabCls}>
          <Bell className="h-5 w-5" /> {t("tab.alerts")}
          {unread > 0 && (
            <span data-testid="citizen-unread-count" className="absolute right-[22%] top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>
          )}
        </NavLink>
        <NavLink to="/citizen/profile" data-testid="citizen-profile-link" aria-label={t("tab.profile")} className={tabCls}><User className="h-5 w-5" /> {t("tab.profile")}</NavLink>
      </nav>
    </div>
  );
}
