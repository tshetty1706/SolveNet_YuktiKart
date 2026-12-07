import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ClipboardList, Clock3, Flag, Gavel, Inbox, RefreshCw, Search, ShieldCheck, Wrench } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/context/AuthContext";
import { api, mediaSrc } from "@/lib/api";
import AdminMap from "@/components/maps/AdminMap";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { MockAiBadge, PriorityBadge, StatusChip } from "@/components/common/Badges";
import { PhotoPlaceholder } from "@/components/common/Placeholders";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { CATEGORY_LABELS, PRIORITY, TAB_DEFS, flagText, inTab } from "@/lib/civic";

const selCls = "h-12 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-slate-800";
const FILTER_KEY = "solvenet_admin_filters";
const EMPTY_FILTERS = { ward: "", priority: "", category: "", q: "" };

export const useTickets = (version, includeAll = false) => {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/tickets", { params: includeAll ? { include_merged: true } : {}, headers: { "Cache-Control": "no-cache" } })
      .then((r) => setData(r.data)).catch(() => setData({ items: [], error: true }));
  }, [version, includeAll]);
  return data;
};

const lastReportAt = (t) => {
  const stamps = (t.reports || []).map((r) => r.timestamp).filter(Boolean);
  return new Date(t.reportCount > 1 && stamps.length ? stamps[stamps.length - 1] : t.createdAt);
};

function TicketCard({ t, onOpen }) {
  const flags = [...new Set([...(t.evidenceFlags || []), ...(t.evidenceStatus === "REVIEW_REQUIRED" ? ["REVIEW_REQUIRED"] : [])])];
  const open = () => onOpen(t.id);
  return (
    <li data-testid={`ticket-card-${t.id}`} className={`${cardCls} overflow-hidden`}>
      <div className="flex flex-col gap-3 p-3 md:flex-row md:items-center">
        <div role="button" tabIndex={0} data-testid={`ticket-open-${t.id}`} onClick={open}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()} className="flex min-w-0 flex-1 cursor-pointer gap-3 rounded-xl hover:bg-slate-50">
          {t.mediaUrl ? <img src={mediaSrc(t.mediaUrl)} alt="" data-testid={`ticket-thumb-${t.id}`} className="h-[90px] w-[120px] shrink-0 rounded-xl object-cover" />
            : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-[90px] w-[120px] shrink-0 !p-1 text-[9px]" />}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-bold text-slate-900">{t.id}</span>
              <PriorityBadge level={t.priority.level} total={t.priority.total} priority={t.priority} />
              <span data-testid={`ticket-report-count-${t.id}`} className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-900">
                {t.reportCount} {t.reportCount === 1 ? "report" : "reports"}
              </span>
              {t.hiddenFromFeed && <span data-testid={`ticket-hidden-${t.id}`} className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">Hidden from feed</span>}
              {t.flaggedForReview && <span data-testid={`ticket-flagged-${t.id}`} className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900">Flagged for review</span>}
              {t.possibleDuplicateOf && (
                <span data-testid={`ticket-possible-dup-${t.id}`} className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Possible duplicate of {t.possibleDuplicateOf}</span>
              )}
              {flags.map((f) => <span key={f} className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{flagText(f)}</span>)}
            </div>
            <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]} · <span className="font-normal text-slate-600">{t.ward || "Outside wards"}</span></p>
            <p data-testid={`ticket-place-${t.id}`} className="truncate text-xs text-slate-600">{t.placeName} · {t.department}</p>
            <p className="text-xs text-slate-500">{formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}</p>
            {t.reportCount > 1 && <p data-testid={`ticket-new-report-${t.id}`} className="text-xs font-semibold text-[#066932]">New report added {formatDistanceToNow(lastReportAt(t), { addSuffix: true })}</p>}
            <p data-testid={`ticket-summary-${t.id}`} className="mt-0.5 line-clamp-2 text-sm text-slate-700">{t.text || "No description."}</p>
            <span className="mt-1.5 inline-block"><StatusChip status={t.status} /></span>
          </div>
        </div>
        <button type="button" data-testid={`ticket-view-details-${t.id}`} onClick={open}
          className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-xl bg-[#07833F] px-5 text-sm font-bold text-white hover:bg-[#066932] md:w-auto">View details</button>
      </div>
    </li>
  );
}

const TILES = [
  { key: "new", label: "New / Unassigned", icon: ClipboardList, cls: "bg-[#E7F7EA]", ring: "border-[#07833F]", ic: "text-[#07833F]" },
  { key: "in-progress", label: "In Progress", icon: Wrench, cls: "bg-blue-50", ring: "border-blue-500", ic: "text-blue-700" },
  { key: "pending-closure", label: "Pending Closure", icon: Clock3, cls: "bg-amber-50", ring: "border-amber-500", ic: "text-amber-700" },
  { key: "escalated", label: "Needs a Decision", icon: Gavel, cls: "bg-purple-50", ring: "border-purple-500", ic: "text-purple-700" },
  { key: "review", label: "Review", icon: Flag, cls: "bg-rose-50", ring: "border-rose-500", ic: "text-rose-700" },
];

export function AdminTabPage() {
  const { tab } = useParams();
  const { version } = useOutletContext();
  const { user } = useAuth();
  const [bump, setBump] = useState(0);
  const nav = useNavigate();
  const loc = useLocation();
  const openTicket = (id) => nav(`/admin/ticket/${id}`, { state: { from: `${loc.pathname}${loc.search}` } });
  const data = useTickets(`${version}-${bump}-${tab}`, true);
  const def = TAB_DEFS.find((t) => t.key === tab) || TAB_DEFS[0];
  const [flt, setFlt] = useState(() => { try { return { ...EMPTY_FILTERS, ...JSON.parse(sessionStorage.getItem(FILTER_KEY)) }; } catch { return EMPTY_FILTERS; } });
  useEffect(() => { sessionStorage.setItem(FILTER_KEY, JSON.stringify(flt)); }, [flt]);
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) setBump((b) => b + 1); }, 15000);
    return () => clearInterval(id);
  }, []);
  const items = data?.items || [];
  const q = flt.q.trim().toLowerCase();
  const matches = (t) => !q || [t.id, t.placeName, t.ward, t.text, t.department, CATEGORY_LABELS[t.primaryCategory]].some((v) => (v || "").toLowerCase().includes(q));
  const inFilters = (t) => matches(t) && (!flt.ward || t.ward === flt.ward) && (!flt.priority || t.priority.level === flt.priority) && (!flt.category || t.primaryCategory === flt.category);
  const inThisTab = items.filter((t) => inTab(def, t));
  const list = inThisTab.filter(inFilters);
  if (def.key === "new") list.sort((a, b) => lastReportAt(b) - lastReportAt(a));
  if (def.key === "all") list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const PAGE = 20;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [def.key, flt]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const shown = list.slice((Math.min(page, pages) - 1) * PAGE, Math.min(page, pages) * PAGE);
  const hidden = inThisTab.length - list.length;
  const count = (d) => items.filter((t) => inTab(d, t)).length;
  const wards = [...new Set(items.map((t) => t.ward).filter(Boolean))].sort();
  const sc = user.adminScope;
  const dept = sc === "all" ? "All Departments" : `${sc.department} Department`;
  const pill = (on) => `inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors ${on ? "border-[#07833F] bg-[#07833F] text-white" : "border-slate-200 bg-white text-[#0F172A] hover:bg-[#E7F7EA]"}`;
  return (
    <div>
      <section data-testid="admin-banner" className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="relative z-10 flex items-center gap-4 p-5 sm:p-6 md:max-w-[62%]">
          <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#07833F] text-white sm:grid"><ShieldCheck className="h-7 w-7" /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h1 data-testid="admin-banner-title" className="text-2xl font-extrabold text-[#0F172A]">{dept}</h1><span className="rounded-full bg-[#E7F7EA] px-2.5 py-0.5 text-xs font-bold text-[#066932]">Operations Role</span></div>
            <p className="mt-1 text-sm text-[#475569]">Manage and resolve civic issue reports for your department.</p>
          </div>
        </div>
        <img src="/images/admin-banner.jpg" alt="" aria-hidden="true" className="absolute inset-y-0 right-0 hidden h-full w-[42%] object-cover md:block [-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_30%)] [mask-image:linear-gradient(to_right,transparent_0%,black_30%)]" />
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5" data-testid="admin-tiles">
        {TILES.map(({ key, label, icon: Icon, cls, ring, ic }) => (
          <Link key={key} to={`/admin/${key}`} data-testid={`admin-tile-${key}`} className={`flex items-center gap-3 rounded-2xl border-2 p-4 transition-colors ${cls} ${def.key === key ? ring : "border-transparent"}`}>
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white ${ic}`}><Icon className="h-5 w-5" /></span>
            <span className="min-w-0"><span data-testid={`admin-tile-count-${key}`} className="block text-2xl font-extrabold leading-none text-[#0F172A]">{data ? count(TAB_DEFS.find((d) => d.key === key)) : "–"}</span><span className="mt-1 block text-xs font-semibold text-[#475569]">{label}</span></span>
          </Link>
        ))}
      </div>

      <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0" data-testid="admin-dash-tabs">
        {TAB_DEFS.map((d) => (
          <NavLink key={d.key} to={`/admin/${d.key}`} data-testid={`admin-tab-${d.key}`} className={({ isActive }) => pill(isActive)}>
            {d.label} <span data-testid={`admin-tab-pill-count-${d.key}`} className="rounded-full bg-black/10 px-2 py-0.5 text-xs">{data ? count(d) : "…"}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3"><h2 className="text-2xl font-extrabold text-[#0F172A]">{def.label} Tickets</h2>
            <span data-testid={`admin-tab-count-${def.key}`} className="rounded-full bg-[#07833F] px-3 py-0.5 text-sm font-bold text-white">{data ? list.length : "…"}</span></div>
          <p className="mt-1 text-sm text-[#475569]">{def.blurb}</p>
        </div>
        <button type="button" data-testid="admin-refresh-button" onClick={() => setBump((b) => b + 1)} className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border-2 border-[#07833F] bg-white px-4 text-sm font-bold text-[#07833F] hover:bg-[#E7F7EA]"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </div>

      <div data-testid="admin-filters" className="mb-4 mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <select data-testid="filter-ward" aria-label="Filter by ward" value={flt.ward} onChange={(e) => setFlt({ ...flt, ward: e.target.value })} className={selCls}>
          <option value="">All Wards</option>{wards.map((w) => <option key={w} value={w}>{w}</option>)}
        </select>
        <select data-testid="filter-priority" aria-label="Filter by priority" value={flt.priority} onChange={(e) => setFlt({ ...flt, priority: e.target.value })} className={selCls}>
          <option value="">All Priorities</option>{["P1", "P2", "P3", "P4"].map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}
        </select>
        <select data-testid="filter-category" aria-label="Filter by category" value={flt.category} onChange={(e) => setFlt({ ...flt, category: e.target.value })} className={selCls}>
          <option value="">All Categories</option>{Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="relative block">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input data-testid="filter-search" aria-label="Search tickets" value={flt.q} onChange={(e) => setFlt({ ...flt, q: e.target.value })} placeholder="Search by ID, location or keyword"
            className={`${selCls} pl-9 font-normal placeholder:text-slate-500 focus:border-[#07833F] focus:outline-none`} />
        </label>
      </div>
      {hidden > 0 && (
        <p data-testid="admin-filters-hint" className="mb-3 rounded-xl bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">
          {hidden} {hidden === 1 ? "ticket is" : "tickets are"} hidden by your filters.{" "}
          <button type="button" data-testid="admin-clear-filters" onClick={() => setFlt(EMPTY_FILTERS)} className="underline">Clear filters</button>
        </p>
      )}
      {!data && <div data-testid="admin-list-loading" className="space-y-3">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-28 w-full rounded-2xl" />)}</div>}
      {data?.error && <p data-testid="admin-list-error" className="rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-900">We could not load tickets right now. Please refresh the page.</p>}
      <ul className="space-y-3" data-testid={`admin-tab-list-${def.key}`}>
        {shown.map((t) => <TicketCard key={t.id} t={t} onOpen={openTicket} />)}
      </ul>
      {list.length > PAGE && (
        <div data-testid="admin-pagination" className="mt-4 flex items-center justify-center gap-3">
          <button type="button" data-testid="admin-page-prev" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold disabled:opacity-40">Previous</button>
          <span data-testid="admin-page-label" className="text-sm font-semibold text-slate-700">Page {Math.min(page, pages)} of {pages}</span>
          <button type="button" data-testid="admin-page-next" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold disabled:opacity-40">Next</button>
        </div>
      )}
      {data && !data.error && list.length === 0 && (
        <div data-testid="admin-tab-empty" className={`${cardCls} flex flex-col items-center gap-2 p-8 text-center text-slate-600`}>
          <Inbox className="h-8 w-8 text-slate-500" />
          <p className="font-semibold text-slate-800">Nothing here right now</p>
          <p className="text-sm">New tickets will show up here as citizens report issues.</p>
        </div>
      )}
    </div>
  );
}

export function AdminMapPage() {
  const { version } = useOutletContext();
  const data = useTickets(version);
  const [mode, setMode] = useState("markers");
  const items = data?.items || [];
  const counts = items.reduce((a, t) => ({ ...a, [t.priority.level]: (a[t.priority.level] || 0) + 1 }), {});
  return (
    <div data-testid="admin-map-page">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Ticket map</h1>
        <span data-testid="map-ticket-count" className="rounded-full bg-[#1D4ED8] px-3 py-0.5 text-sm font-bold text-white">
          {data ? `${items.length} tickets` : "loading…"}
        </span>
        {items.some((t) => t.mock) && <MockAiBadge />}
        {items.some((t) => t.mock) && <span className="text-sm text-slate-600">The AI models are missing, so some results are mocked.</span>}
      </div>
      <div className="mb-3 flex flex-wrap gap-2" data-testid="map-legend">
        {Object.entries(PRIORITY).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold">
            <span className="h-3 w-3 rounded-full" style={{ background: v.color }} /> {v.label} ({counts[k] || 0})
          </span>
        ))}
      </div>
      <div role="group" aria-label="Map view" data-testid="map-mode-toggle" className="mb-3 inline-flex overflow-hidden rounded-xl border border-slate-300 bg-white">
        {[["markers", "Markers"], ["heatmap", "Heatmap"], ["corridors", "Problem areas"]].map(([k, l]) => (
          <button key={k} type="button" data-testid={`map-mode-${k}`} aria-pressed={mode === k} onClick={() => setMode(k)}
            className={`h-12 px-4 text-sm font-semibold ${mode === k ? "bg-blue-700 text-white" : "text-slate-700 hover:bg-slate-50"}`}>{l}</button>
        ))}
      </div>
      {mode !== "markers" && <p data-testid="map-mode-note" className="mb-3 text-sm text-slate-600">{mode === "heatmap" ? "One point per open ticket, weighted by priority score. Merged, closed and possible-duplicate tickets are left out." : "Red zones: 3 or more open tickets of the same kind within 250 m of each other."}</p>}
      <ErrorBoundary key={mode} name={`${mode} map view`}><AdminMap tickets={items} mode={mode} /></ErrorBoundary>
    </div>
  );
}
