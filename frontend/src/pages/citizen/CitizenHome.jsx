import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { AlertTriangle, ClipboardList, FileText, MapPinned, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, mediaSrc } from "@/lib/api";
import { CATEGORY_LABELS, FRIENDLY_STATUS } from "@/lib/civic";
import TicketDetail from "@/components/tickets/TicketDetail";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { ComingSoon, PhotoPlaceholder } from "@/components/common/Placeholders";

const BIG = [
  { to: "/citizen/report", id: "report", title: "Report an issue", sub: "Pothole, garbage, waterlogging, leak", icon: AlertTriangle, cls: "bg-red-600 hover:bg-red-700" },
  { to: "/citizen/track", id: "track", title: "Track my issue", sub: "See where your report stands", icon: ClipboardList, cls: "bg-[#1D4ED8] hover:bg-[#1E3A8A]" },
  { to: "/citizen/feed", id: "feed", title: "Nearby feed", sub: "Issues close to your home pin", icon: MapPinned, cls: "bg-slate-800 hover:bg-slate-900" },
];

export function CitizenHome() {
  const { user } = useAuth();
  const [reports, setReports] = useState(null);
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    api.get("/reports/mine").then((r) => setReports(r.data.items)).catch(() => setReports([]));
  }, []);
  return (
    <div>
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Citizen home</p>
      <h1 data-testid="citizen-welcome" className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Hello, {user?.name?.split(" ")[0]}</h1>
      <div className="mt-5 space-y-4">
        {BIG.map((b, i) => (
          <Link key={b.id} to={b.to} data-testid={`citizen-big-button-${b.id}`}
            className={`sn-rise flex min-h-[96px] items-center gap-4 rounded-2xl px-5 py-4 text-white shadow-md transition-colors ${b.cls}`} style={{ animationDelay: `${i * 80}ms` }}>
            <b.icon className="h-9 w-9 shrink-0" />
            <span className="flex-1">
              <span className="block text-xl font-bold">{b.title}</span>
              <span className="block text-sm opacity-90">{b.sub}</span>
            </span>
            <ChevronRight className="h-6 w-6 opacity-80" />
          </Link>
        ))}
      </div>
      <section className={`mt-6 p-4 ${cardCls}`} data-testid="my-reports-section">
        <h2 className="text-lg font-semibold text-slate-900">My reports</h2>
        {reports === null && <div data-testid="my-reports-loading" className="mt-3 space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-20 w-full rounded-xl" />)}</div>}
        {reports?.length === 0 && (
          <div data-testid="my-reports-empty" className="mt-3 flex flex-col items-center gap-1 rounded-xl bg-slate-50 p-6 text-center">
            <FileText className="h-7 w-7 text-slate-400" />
            <p className="font-semibold text-slate-800">No reports yet</p>
            <p className="text-sm text-slate-600">Tap "Report an issue" to send your first one.</p>
          </div>
        )}
        <ul className="mt-2 space-y-3">
          {reports?.map((r) => (
            <li key={r.id} data-testid={`my-report-${r.id}`} role="button" tabIndex={0} onClick={() => setOpenId(r.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpenId(r.id)}
              className="flex min-h-[72px] cursor-pointer gap-3 rounded-xl border border-[#E2E8F0] p-2 hover:bg-slate-50">
              {r.mediaUrl ? <img src={mediaSrc(r.mediaUrl)} alt="" className="h-16 w-16 rounded-md object-cover" /> : <PhotoPlaceholder label={r.photoLabel || "Placeholder"} className="h-16 w-16 shrink-0 !p-1 text-[8px]" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900">{r.id}</p>
                <p className="truncate text-sm text-slate-700">{CATEGORY_LABELS[r.category] || r.category} · {r.placeName}</p>
                <p className="text-xs text-slate-500">{FRIENDLY_STATUS[r.status] || r.status} · {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <TicketDetail open={!!openId} onClose={() => setOpenId(null)} mode="citizen" id={openId} />
    </div>
  );
}

export const FeedPlaceholder = () => (
  <ComingSoon testid="placeholder-feed" title="Nearby feed" phase="a later phase"
    bullets={["Issues within your neighbour radius", "Confirm / not present / cannot verify buttons", "Before and after photos of fixed issues"]} backTo="/citizen" />
);
