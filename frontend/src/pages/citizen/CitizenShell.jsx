import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronLeft, User } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common/ui-bits";

export default function CitizenShell() {
  const { user } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const atHome = loc.pathname === "/citizen";

  useEffect(() => {
    api.get("/notifications").then((r) => setUnread(r.data.unread)).catch(() => {});
  }, [loc.pathname]);

  return (
    <div className="mx-auto min-h-screen max-w-md border-x border-slate-200 bg-[#F4F6F9] shadow-xl" data-testid="citizen-shell">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md">
        {atHome ? (
          <Logo />
        ) : (
          <button data-testid="citizen-back-button" onClick={() => nav("/citizen")} className="inline-flex h-11 items-center gap-1 font-semibold text-[#0D2C54]">
            <ChevronLeft className="h-5 w-5" /> Home
          </button>
        )}
        <div className="flex items-center gap-2">
          {user?.ward && <span data-testid="citizen-ward-chip" className="hidden rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 min-[380px]:inline">{user.ward}</span>}
          <Link to="/citizen/notifications" data-testid="citizen-notification-bell" aria-label="Notifications"
            className="relative grid h-11 w-11 place-items-center rounded-full border border-slate-300 bg-white">
            <Bell className="h-5 w-5 text-slate-800" />
            {unread > 0 && (
              <span data-testid="citizen-unread-count"
                className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
                {unread}
              </span>
            )}
          </Link>
          <Link to="/citizen/profile" data-testid="citizen-profile-link" aria-label="Profile"
            className="grid h-11 w-11 place-items-center rounded-full bg-[#0D2C54] text-white">
            <User className="h-5 w-5" />
          </Link>
        </div>
      </header>
      <main className="px-4 py-5"><Outlet /></main>
    </div>
  );
}
