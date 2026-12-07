import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, ClipboardList, Home, Info, MapPinned, PlusCircle, User } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "@/components/common/BrandLogo";
import { DemoBanner } from "@/components/common/DemoBanner";
import { Footer } from "@/components/common/Footer";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";

const tabCls = ({ isActive }) =>
  `flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-center text-[11px] font-semibold leading-[1.15] transition-colors sm:text-xs ${isActive ? "bg-[#E7F7EA] text-[#07833F]" : "text-[#475569] hover:bg-slate-50"}`;
const iconBtn = "relative grid h-12 w-12 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-[#0F172A] hover:bg-[#E7F7EA]";

export default function CitizenShell() {
  const { user } = useAuth();
  const { t } = useT();
  const loc = useLocation();
  const [unread, setUnread] = useState(0);
  const isHome = loc.pathname === "/citizen";

  useEffect(() => {
    api.get("/notifications").then((r) => setUnread(r.data.unread)).catch(() => {});
  }, [loc.pathname]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F3FAF6] pb-[calc(88px+env(safe-area-inset-bottom))]" data-testid="citizen-shell">
      <DemoBanner />
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <Link to="/citizen" data-testid="citizen-logo-link" className="min-w-0"><BrandLogo hideTagline /></Link>
          <span className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSwitcher compact />
            <Link to="/about" data-testid="menu-about-link" aria-label={t("nav.about")} className={`${iconBtn} hidden sm:grid`}><Info className="h-5 w-5" /></Link>
            <Link to="/citizen/notifications" data-testid="citizen-notification-bell" aria-label={t("ch.bell")} className={iconBtn}>
              <Bell className="h-5 w-5" />
              {unread > 0 && (
                <span data-testid="citizen-unread-count" className="absolute -right-0.5 -top-0.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>
              )}
            </Link>
            <Link to="/citizen/profile" data-testid="citizen-profile-link" aria-label={t("ch.avatar")}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#07833F] text-lg font-bold text-white hover:bg-[#066932]">
              {(user?.name || "?").trim().charAt(0).toUpperCase()}
            </Link>
          </span>
        </div>
        {user?.ward && <span data-testid="citizen-ward-chip" className="sr-only">{user.ward}</span>}
      </header>
      <main className={`theme-green mx-auto w-full px-4 py-5 sm:px-6 ${isHome ? "max-w-[900px]" : "max-w-2xl"}`}><Outlet /></main>
      <Footer />
      <nav data-testid="citizen-tabbar" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-[900px] grid-cols-5 gap-1 px-1 py-1.5">
          <NavLink to="/citizen" end data-testid="citizen-tab-home" className={tabCls}><Home className="h-5 w-5" /> <span>{t("ch.tab.home")}</span></NavLink>
          <NavLink to="/citizen/report" data-testid="citizen-tab-report" className={tabCls}><PlusCircle className="h-5 w-5" /> <span>{t("ch.tab.report")}</span></NavLink>
          <NavLink to="/citizen/track" data-testid="citizen-tab-track" className={tabCls}><ClipboardList className="h-5 w-5" /> <span>{t("ch.tab.mine")}</span></NavLink>
          <NavLink to="/citizen/feed" data-testid="citizen-tab-feed" className={tabCls}><MapPinned className="h-5 w-5" /> <span>{t("ch.tab.nearby")}</span></NavLink>
          <NavLink to="/citizen/profile" data-testid="citizen-tab-profile" className={tabCls}><User className="h-5 w-5" /> <span>{t("ch.tab.profile")}</span></NavLink>
        </div>
      </nav>
    </div>
  );
}
