import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { AlertTriangle, ClipboardList, FileText, MapPinned, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, mediaSrc } from "@/lib/api";
import { FRIENDLY_STATUS } from "@/lib/civic";
import { useT } from "@/lib/i18n";
import TicketDetail from "@/components/tickets/TicketDetail";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { PhotoPlaceholder } from "@/components/common/Placeholders";

const BIG = [
  { to: "/citizen/report", id: "report", icon: AlertTriangle, cls: "bg-red-600 hover:bg-red-700" },
  { to: "/citizen/track", id: "track", icon: ClipboardList, cls: "bg-[#1D4ED8] hover:bg-[#1E3A8A]" },
  { to: "/citizen/feed", id: "feed", icon: MapPinned, cls: "bg-slate-800 hover:bg-slate-900" },
];

export function CitizenHome() {
  const { user } = useAuth();
  const { t } = useT();
  const [reports, setReports] = useState(null);
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    api.get("/reports/mine").then((r) => setReports(r.data.items)).catch(() => setReports([]));
  }, []);
  return (
    <div>
      <h1 data-testid="citizen-welcome" className="text-3xl font-extrabold tracking-tight text-slate-900">{t("home.hello", { name: user?.name?.split(" ")[0] })}</h1>
      <p className="mt-1 text-base text-slate-700">{t("home.help")}</p>
      <div className="mt-5 space-y-4">
        {BIG.map((b, i) => (
          <Link key={b.id} to={b.to} data-testid={`citizen-big-button-${b.id}`}
            className={`sn-rise flex min-h-[96px] items-center gap-4 rounded-2xl px-5 py-4 text-white shadow-md transition-colors ${b.cls}`} style={{ animationDelay: `${i * 80}ms` }}>
            <b.icon className="h-9 w-9 shrink-0" />
            <span className="flex-1">
              <span className="block text-xl font-bold">{t(`home.${b.id}.title`)}</span>
              <span className="block text-base">{t(`home.${b.id}.sub`)}</span>
            </span>
            <ChevronRight className="h-6 w-6 opacity-80" />
          </Link>
        ))}
      </div>
      <section className={`mt-6 p-4 ${cardCls}`} data-testid="my-reports-section">
        <h2 className="text-xl font-semibold text-slate-900">{t("home.mine")}</h2>
        <p className="text-base text-slate-700">{t("home.mineHelp")}</p>
        {reports === null && <div data-testid="my-reports-loading" className="mt-3 space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-20 w-full rounded-xl" />)}</div>}
        {reports?.length === 0 && (
          <div data-testid="my-reports-empty" className="mt-3 flex flex-col items-center gap-1 rounded-xl bg-slate-50 p-6 text-center">
            <FileText className="h-7 w-7 text-slate-500" />
            <p className="text-lg font-semibold text-slate-900">{t("home.emptyTitle")}</p>
            <p className="text-base text-slate-700">{t("home.emptyHint")}</p>
          </div>
        )}
        <ul className="mt-2 space-y-3">
          {reports?.map((r) => (
            <li key={r.id} data-testid={`my-report-${r.id}`} role="button" tabIndex={0} onClick={() => setOpenId(r.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpenId(r.id)}
              className="flex min-h-[72px] cursor-pointer gap-3 rounded-xl border border-[#E2E8F0] p-2 hover:bg-slate-50">
              {r.mediaUrl ? <img src={mediaSrc(r.mediaUrl)} alt="" className="h-16 w-16 rounded-md object-cover" /> : <PhotoPlaceholder label={r.photoLabel || "Placeholder"} className="h-16 w-16 shrink-0 !p-1 text-[8px]" />}
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-slate-900">{r.id}</p>
                <p className="truncate text-base text-slate-800">{t(`cat.${r.category}`, null, r.category)} · {r.placeName}</p>
                <p className="text-sm text-slate-600">{t(`st.${r.status}`, null, FRIENDLY_STATUS[r.status] || r.status)} · {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <TicketDetail open={!!openId} onClose={() => setOpenId(null)} mode="citizen" id={openId} />
    </div>
  );
}
