import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Camera, CheckCircle2, ChevronRight, Clock3, FileSearch, FileText, Layers, Users, Wrench } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, mediaSrc } from "@/lib/api";
import { FRIENDLY_STATUS } from "@/lib/civic";
import { useT } from "@/lib/i18n";
import TicketDetail from "@/components/tickets/TicketDetail";
import { Skeleton } from "@/components/ui/skeleton";
import { PhotoPlaceholder } from "@/components/common/Placeholders";

const BIG = [
  { to: "/citizen/report", id: "report", icon: Camera, main: true },
  { to: "/citizen/track", id: "track", icon: FileSearch },
  { to: "/citizen/feed", id: "feed", icon: Users },
];

const IN_PROGRESS = ["CONFIRMED", "IN_PROGRESS", "PENDING_CLOSURE_APPROVAL", "PENDING_VERIFICATION"];
const REVIEW = ["NEW", "NEEDS_EVIDENCE", "OUTSIDE_JURISDICTION", "DISPUTED", "REJECTED", "INCONCLUSIVE"];

const STATS = [
  { k: "total", icon: Layers, cls: "bg-[#E7F7EA] text-[#07833F]", test: (r) => !!r },
  { k: "progress", icon: Wrench, cls: "bg-blue-50 text-blue-700", test: (r) => IN_PROGRESS.includes(r.status) },
  { k: "review", icon: Clock3, cls: "bg-amber-50 text-amber-700", test: (r) => REVIEW.includes(r.status) },
  { k: "resolved", icon: CheckCircle2, cls: "bg-[#E7F7EA] text-[#07833F]", test: (r) => r.status.startsWith("VERIFIED") },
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
      <section className="relative overflow-hidden rounded-3xl md:grid md:grid-cols-[1fr_1.1fr] md:items-center" data-testid="citizen-hero">
        <div className="md:py-6">
          <h1 data-testid="citizen-welcome" className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">{t("home.hello", { name: user?.name?.split(" ")[0] })} <span aria-hidden="true">👋</span></h1>
          <p className="mt-2 max-w-sm text-base text-[#475569]">{t("ch.sub")}</p>
        </div>
        <img src="/images/home-banner.jpg" alt={t("ch.bannerAlt")} data-testid="citizen-banner" width="956" height="312"
          className="mt-4 h-[120px] w-full rounded-2xl object-cover md:mt-0 md:h-[170px] md:rounded-2xl md:[-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_30%,black_100%)] md:[mask-image:linear-gradient(to_right,transparent_0%,black_30%,black_100%)]" />
      </section>

      <div className="mt-5 grid gap-3 lg:grid-cols-3 lg:gap-4">
        {BIG.map((b, i) => (
          <Link key={b.id} to={b.to} data-testid={`citizen-big-button-${b.id}`}
            className={`sn-rise group relative flex min-h-[88px] items-center gap-3 rounded-2xl p-4 shadow-sm transition-colors lg:min-h-[150px] lg:flex-col lg:items-start lg:justify-between lg:gap-4 lg:p-5 ${b.main ? "bg-[#07833F] text-white hover:bg-[#066932]" : "border border-slate-200 bg-white text-[#0F172A] hover:bg-[#F3FAF6]"}`}
            style={{ animationDelay: `${i * 80}ms` }}>
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${b.main ? "bg-white/20" : "bg-[#E7F7EA] text-[#07833F]"}`}><b.icon className="h-6 w-6" /></span>
            <span className="min-w-0 flex-1 lg:pr-10">
              <span className="block text-lg font-bold leading-tight">{t(`ch.${b.id}.t`)}</span>
              <span className={`mt-0.5 block text-sm leading-snug ${b.main ? "text-white/90" : "text-[#475569]"}`}>{t(`ch.${b.id}.s`)}</span>
            </span>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full lg:absolute lg:bottom-4 lg:right-4 ${b.main ? "bg-white/20" : "bg-[#E7F7EA] text-[#07833F]"}`}><ChevronRight className="h-5 w-5" /></span>
          </Link>
        ))}
      </div>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" data-testid="my-reports-section">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#0F172A]"><Layers className="h-5 w-5 text-[#07833F]" /> {t("ch.mine")}</h2>
          <Link to="/citizen/track" data-testid="my-reports-view-all" className="inline-flex min-h-[48px] items-center gap-1 px-1 text-sm font-bold text-[#07833F]">{t("ch.viewAll")} <ChevronRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2.5 lg:grid-cols-4" data-testid="my-reports-stats">
          {STATS.map(({ k, icon: Icon, cls, test }) => (
            <div key={k} data-testid={`stat-${k}`} className={`flex items-center gap-2.5 rounded-xl p-3 ${cls.split(" ")[0]}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white ${cls.split(" ")[1]}`}><Icon className="h-4 w-4" /></span>
              <span className="min-w-0">
                <span data-testid={`stat-${k}-count`} className="block text-xl font-extrabold leading-none text-[#0F172A]">{reports === null ? "–" : reports.filter(test).length}</span>
                <span className="mt-0.5 block text-xs font-medium leading-tight text-[#475569]">{t(`ch.stat.${k}`)}</span>
              </span>
            </div>
          ))}
        </div>
        {reports === null && <div data-testid="my-reports-loading" className="mt-3 space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-20 w-full rounded-xl" />)}</div>}
        {reports?.length === 0 && (
          <div data-testid="my-reports-empty" className="mt-3 flex flex-col items-center gap-1 rounded-xl bg-[#F3FAF6] p-6 text-center">
            <FileText className="h-7 w-7 text-[#07833F]" />
            <p className="text-lg font-semibold text-[#0F172A]">{t("home.emptyTitle")}</p>
            <p className="text-base text-[#475569]">{t("home.emptyHint")}</p>
          </div>
        )}
        <ul className="mt-3 space-y-3">
          {reports?.slice(0, 5).map((r) => (
            <li key={r.id} data-testid={`my-report-${r.id}`} role="button" tabIndex={0} onClick={() => setOpenId(r.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpenId(r.id)}
              className="flex min-h-[72px] cursor-pointer gap-3 rounded-xl border border-slate-200 p-2 hover:bg-[#F3FAF6]">
              {r.mediaUrl ? <img src={mediaSrc(r.mediaUrl)} alt="" className="h-16 w-16 shrink-0 rounded-md object-cover" /> : <PhotoPlaceholder label={r.photoLabel || "Placeholder"} className="h-16 w-16 shrink-0 !p-1 text-[8px]" />}
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-[#0F172A]">{r.id}</p>
                <p className="truncate text-base text-slate-800">{t(`cat.${r.category}`, null, r.category)} · {r.placeName}</p>
                <p className="text-sm text-[#475569]">{t(`st.${r.status}`, null, FRIENDLY_STATUS[r.status] || r.status)} · {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <TicketDetail open={!!openId} onClose={() => setOpenId(null)} mode="citizen" id={openId} />
    </div>
  );
}
