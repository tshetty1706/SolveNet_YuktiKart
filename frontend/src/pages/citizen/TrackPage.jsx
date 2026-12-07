import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { api, mediaSrc } from "@/lib/api";
import { FRIENDLY_STATUS } from "@/lib/civic";
import { GROUPS } from "@/lib/reportGroups";
import TicketDetail from "@/components/tickets/TicketDetail";
import { Skeleton } from "@/components/ui/skeleton";
import { PhotoPlaceholder } from "@/components/common/Placeholders";
import { useT } from "@/lib/i18n";

const FILTERS = ["all", "progress", "review", "resolved"];

export default function TrackPage() {
  const { t } = useT();
  const [reports, setReports] = useState(null);
  const [filter, setFilter] = useState("all");
  const [value, setValue] = useState("");
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    api.get("/reports/mine").then((r) => setReports(r.data.items)).catch(() => setReports([]));
  }, []);

  const find = (e) => {
    e.preventDefault();
    const v = value.trim().toUpperCase();
    if (!/^SLV-\d{4,}$/.test(v)) return toast.error(t("track.bad"));
    setOpenId(v);
  };
  const shown = (reports || []).filter(GROUPS[filter]);
  const count = (k) => (reports || []).filter(GROUPS[k]).length;
  const chip = (on) => `h-12 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${on ? "border-[#07833F] bg-[#07833F] text-white" : "border-slate-200 bg-white text-[#475569] hover:bg-[#E7F7EA]"}`;

  return (
    <div data-testid="track-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A]">{t("ch.mine")}</h1>
      <p className="mt-1 text-base text-[#475569]">{t("mr.help")}</p>

      <div data-testid="my-reports-filters" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {FILTERS.map((k) => (
          <button key={k} type="button" data-testid={`my-reports-filter-${k}`} onClick={() => setFilter(k)} className={chip(filter === k)}>
            {t(`mr.f.${k}`)}{reports ? ` (${count(k)})` : ""}
          </button>
        ))}
      </div>

      <ul className="mt-4 space-y-3" data-testid="my-reports-list">
        {reports === null && [0, 1, 2].map((k) => <Skeleton key={k} className="h-24 w-full rounded-2xl" />)}
        {reports && shown.map((r) => (
          <li key={r.id} data-testid={`my-report-${r.id}`} role="button" tabIndex={0} onClick={() => setOpenId(r.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpenId(r.id)}
            className="flex min-h-[88px] cursor-pointer gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:bg-[#F3FAF6]">
            {r.mediaUrl ? <img src={mediaSrc(r.mediaUrl)} alt="" className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover" />
              : <PhotoPlaceholder label={r.photoLabel || "Placeholder"} className="h-[72px] w-[72px] shrink-0 !p-1 text-[8px]" />}
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-[#0F172A]">{r.id}</p>
              <p className="truncate text-sm text-slate-800">{t(`cat.${r.category}`, null, r.category)} · {r.placeName}</p>
              <p className="mt-1 inline-block rounded-full bg-[#E7F7EA] px-2.5 py-0.5 text-xs font-semibold text-[#066932]">{t(`st.${r.status}`, null, FRIENDLY_STATUS[r.status] || r.status)}</p>
              <p className="mt-0.5 text-xs text-[#475569]">{formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</p>
            </div>
          </li>
        ))}
      </ul>
      {reports && shown.length === 0 && (
        <div data-testid="my-reports-empty" className="mt-2 flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <FileText className="h-8 w-8 text-[#07833F]" />
          <p className="text-lg font-semibold text-[#0F172A]">{t(filter === "all" ? "home.emptyTitle" : "mr.emptyFilter")}</p>
          {filter === "all" && <Link to="/citizen/report" data-testid="my-reports-report-link" className="mt-2 inline-flex h-12 items-center rounded-xl bg-[#07833F] px-5 font-semibold text-white hover:bg-[#066932]">{t("ch.report.t")}</Link>}
        </div>
      )}

      <form onSubmit={find} className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="track-by-id">
        <p className="text-base font-bold text-[#0F172A]">{t("mr.find")}</p>
        <p className="text-sm text-[#475569]">{t("track.help")}</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input data-testid="track-id-input" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("track.ph")}
            autoCapitalize="characters" aria-label={t("mr.find")}
            className="h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-[#0F172A] placeholder:text-slate-500 focus:border-[#07833F] focus:outline-none focus:ring-2 focus:ring-[#07833F]/25" />
          <button type="submit" data-testid="track-submit-button" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#07833F] px-5 text-base font-bold text-white hover:bg-[#066932]"><Search className="h-5 w-5" /> {t("track.submit")}</button>
        </div>
      </form>
      <TicketDetail open={!!openId} onClose={() => setOpenId(null)} mode="citizen" id={openId} />
    </div>
  );
}
