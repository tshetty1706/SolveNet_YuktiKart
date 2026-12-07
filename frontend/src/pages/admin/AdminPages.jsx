import { useEffect, useState } from "react";
import { Link, NavLink, useOutletContext, useParams } from "react-router-dom";
import { ChevronDown, ChevronUp, ClipboardList, Clock3, Flag, Inbox, RefreshCw, Search, ShieldCheck, Wrench } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { format, formatDistanceToNow } from "date-fns";
import { api, mediaSrc } from "@/lib/api";
import AdminMap from "@/components/maps/AdminMap";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import TicketDetail from "@/components/tickets/TicketDetail";
import { TicketActions } from "@/components/admin/TicketActions";
import { AdminActions, CLOSURE_ACTIONS, DEMO_ACTIONS, ESCALATED_ACTIONS, REVIEW_ACTIONS } from "@/components/admin/AdminActions";
import { MockAiBadge, PriorityBadge, StatusChip } from "@/components/common/Badges";
import { PhotoPlaceholder } from "@/components/common/Placeholders";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { CATEGORY_LABELS, PRIORITY, TAB_DEFS, flagText, inTab } from "@/lib/civic";

const selCls = "h-12 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-slate-800";
const EVIDENCE_LABELS = { OK: "Looks fine", FLAGGED: "Flagged", REVIEW_REQUIRED: "Needs review", TEXT_BASED: "Based on text only" };

const useTickets = (version) => {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/tickets").then((r) => setData(r.data)).catch(() => setData({ items: [], error: true }));
  }, [version]);
  return data;
};

function ReviewPanel({ t, onChanged }) {
  const vs = t.voteSummary || {};
  const photo = t.reports?.[0]?.photoUrl || t.mediaUrl;
  const responding = (vs.confirms || 0) + (vs.fakes || 0);
  return (
    <div data-testid={`review-panel-${t.id}`} className="border-t border-rose-200 bg-rose-50/60 p-3">
      <p className="text-sm font-bold text-rose-900">Flagged by neighbour votes</p>
      <div className="mt-2 flex gap-3">
        {photo ? <img src={mediaSrc(photo)} alt="Original report" data-testid={`review-photo-${t.id}`} className="h-28 w-28 shrink-0 rounded-xl object-cover" />
          : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-28 w-28 shrink-0 !p-1 text-[9px]" />}
        <div className="min-w-0 flex-1 space-y-1 text-xs text-slate-800">
          <p data-testid={`review-votes-${t.id}`} className="text-sm font-semibold text-slate-900">
            {vs.confirms || 0} confirm · {vs.fakes || 0} not present · {vs.cannotVerify || 0} cannot verify
          </p>
          <p>{responding ? `${Math.round(((vs.fakes || 0) / responding) * 100)}% of responding neighbours said not present` : "No responding votes"}</p>
          <p data-testid={`review-facts-${t.id}`}>
            Priority {t.priority.level} {t.priority.total ?? "–"}/100 · AI severity {t.priority.S ?? "–"}/40
            {t.nearestPoi ? ` · ${t.nearestPoi.distanceM} m from ${t.nearestPoi.name} (${t.nearestPoi.type})` : " · no school, hospital, station or market within 100 m"}
          </p>
          <p data-testid={`review-gps-${t.id}`} className="font-mono text-slate-600">GPS {t.lat.toFixed(5)}, {t.lng.toFixed(5)}</p>
        </div>
      </div>
      <AdminActions ticket={t} onChanged={onChanged} only={REVIEW_ACTIONS} />
    </div>
  );
}

const Shot = ({ url, label, title, testid }) => (
  <figure className="min-w-0 flex-1">
    {url ? <img src={mediaSrc(url)} alt={title} data-testid={testid} className="aspect-[4/3] w-full rounded-xl object-cover" />
      : <PhotoPlaceholder label={label || "No photo"} className="aspect-[4/3] w-full !p-1 text-[9px]" />}
    <figcaption className="mt-1 text-xs font-semibold text-slate-700">{title}</figcaption>
  </figure>
);

function ClosurePanel({ t, onChanged }) {
  const c = t.closure;
  const ac = c.autoCheck || {};
  const before = t.reports?.[0]?.photoUrl || t.mediaUrl;
  return (
    <div data-testid={`closure-panel-${t.id}`} className="border-t border-purple-200 bg-purple-50/60 p-3">
      <p className="text-sm font-bold text-purple-900">Closure waiting for approval</p>
      <div className="mt-2 flex gap-2">
        <Shot url={before} label={t.photoLabel} title="Original report" testid={`closure-before-${t.id}`} />
        <Shot url={c.photoUrl} label={c.photoLabel} title="Closure photo" testid={`closure-after-${t.id}`} />
      </div>
      <div className="mt-2 space-y-1 text-xs text-slate-800">
        <p data-testid={`closure-gps-${t.id}`} className="font-mono">Issue {t.lat.toFixed(5)}, {t.lng.toFixed(5)} · Closure {c.lat?.toFixed(5)}, {c.lng?.toFixed(5)}</p>
        <p data-testid={`closure-distance-${t.id}`}>Closure taken {c.distanceM} m from the issue pin{c.accuracyM != null ? ` · GPS accuracy about ${Math.round(c.accuracyM)} m` : ""}{c.locationSource === "simulated" ? " · simulated (demo)" : ""}</p>
        <p data-testid={`closure-autocheck-${t.id}`}><span className={`mr-1 rounded-full px-2 py-0.5 font-bold ${ac.result === "PASS" ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"}`}>Auto-check {ac.result}</span>{ac.mock && <MockAiBadge />} {ac.reason}</p>
        <p data-testid={`closure-notes-${t.id}`}>Worker notes: {c.notes || "none"}</p>
      </div>
      <AdminActions ticket={t} onChanged={onChanged} only={CLOSURE_ACTIONS} />
    </div>
  );
}

const votesLine = (v = {}) => `${v.fixed || 0} fixed · ${v.notFixed || 0} not fixed · ${v.cannotVerify || 0} cannot verify`;

function VerifyPanel({ t, onChanged }) {
  const end = t.verifyWindow?.end;
  return (
    <div data-testid={`verify-panel-${t.id}`} className="border-t border-purple-200 bg-purple-50/60 p-3">
      <p className="text-sm font-bold text-purple-900">Community verification in progress</p>
      <p data-testid={`verify-votes-${t.id}`} className="mt-1 text-sm font-semibold text-slate-900">Answers so far: {votesLine(t.closureVotes)}</p>
      <p data-testid={`verify-window-${t.id}`} className="text-xs text-slate-700">{end ? `Window ${new Date(end) > new Date() ? "closes" : "closed"} ${format(new Date(end), "d MMM yyyy, h:mm a")}` : "Window not set"}</p>
      <AdminActions ticket={t} onChanged={onChanged} only={DEMO_ACTIONS} />
    </div>
  );
}

function EscalatedPanel({ t, onChanged }) {
  const d = t.finalDecision;
  const before = t.reports?.[0]?.photoUrl || t.mediaUrl;
  const votes = d ? { fixed: d.fixed, notFixed: d.notFixed, cannotVerify: d.cannotVerify } : t.closureVotes;
  return (
    <div data-testid={`escalated-panel-${t.id}`} className="border-t border-rose-200 bg-rose-50/60 p-3">
      <p className="text-sm font-bold text-rose-900">Needs an admin decision</p>
      {t.closure && (
        <div className="mt-2 flex gap-2">
          <Shot url={before} label={t.photoLabel} title="Original report" testid={`escalated-before-${t.id}`} />
          <Shot url={t.closure.photoUrl} label={t.closure.photoLabel} title="Closure photo" testid={`escalated-after-${t.id}`} />
        </div>
      )}
      <p data-testid={`escalated-reason-${t.id}`} className="mt-2 text-sm text-slate-900">{d?.reason || t.closure?.finalReason || "No decision reason was stored."}</p>
      <p data-testid={`escalated-votes-${t.id}`} className="text-xs text-slate-700">
        Reporter: {d ? (d.reporterVote ? d.reporterVote.replace("_", " ") : "no response") : "–"} · Neighbours: {votesLine(votes)}
      </p>
      <AdminActions ticket={t} onChanged={onChanged} only={ESCALATED_ACTIONS} />
    </div>
  );
}

function TicketCard({ t, candidates, onOpen, onChanged, review, closureTab, escalatedTab }) {
  const [more, setMore] = useState(false);
  const flags = [...new Set([...(t.evidenceFlags || []), ...(t.evidenceStatus === "REVIEW_REQUIRED" ? ["REVIEW_REQUIRED"] : [])])];
  const open = () => onOpen(t.id);
  return (
    <li data-testid={`ticket-card-${t.id}`} className={`${cardCls} overflow-hidden`}>
      <div role="button" tabIndex={0} data-testid={`ticket-open-${t.id}`} onClick={open}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()} className="flex cursor-pointer gap-3 p-3 hover:bg-slate-50">
        {t.mediaUrl ? <img src={mediaSrc(t.mediaUrl)} alt="" data-testid={`ticket-thumb-${t.id}`} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
          : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-20 w-20 shrink-0 !p-1 text-[9px]" />}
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
          </div>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]} · <span className="font-normal text-slate-600">{t.ward || "Outside wards"}</span></p>
          <p data-testid={`ticket-place-${t.id}`} className="truncate text-xs text-slate-600">{t.placeName} · {t.department}</p>
          <p className="text-xs text-slate-500">{formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}</p>
          <p data-testid={`ticket-summary-${t.id}`} className="mt-0.5 truncate text-sm text-slate-700">{t.text || t.fusionReason}</p>
          {flags.length > 0 && (
            <p data-testid={`ticket-flags-${t.id}`} className="mt-1 flex flex-wrap gap-1">
              {flags.map((f) => <span key={f} className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{flagText(f)}</span>)}
            </p>
          )}
        </div>
      </div>
      {review && t.flaggedForReview && <ReviewPanel t={t} onChanged={onChanged} />}
      {closureTab && t.closure && t.status === "PENDING_CLOSURE_APPROVAL" && <ClosurePanel t={t} onChanged={onChanged} />}
      {closureTab && t.status === "PENDING_VERIFICATION" && <VerifyPanel t={t} onChanged={onChanged} />}
      {escalatedTab && <EscalatedPanel t={t} onChanged={onChanged} />}
      <div className="border-t border-[#E2E8F0] px-3">
        <button type="button" data-testid={`ticket-details-toggle-${t.id}`} onClick={() => setMore((m) => !m)}
          className="flex h-12 w-full items-center justify-between text-sm font-semibold text-[#1D4ED8]">
          <span className="inline-flex items-center gap-2"><StatusChip status={t.status} /> Details</span>
          {more ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {more && (
          <div data-testid={`ticket-details-${t.id}`} className="space-y-2 pb-3">
            <div data-testid={`ticket-routing-${t.id}`} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
              <p className="mb-0.5 font-semibold text-slate-600">Where it goes</p>
              <p>Ward: {t.ward || "None (outside jurisdiction)"}. {t.wardReason}</p>
              <p>Nearest place: {t.nearestPoi ? `${t.nearestPoi.name} (${t.nearestPoi.type}, about ${t.nearestPoi.distanceM} m)` : "No school, hospital, station or market within 100 m"}.</p>
              <p>Department: {t.department}. {t.routingReason}</p>
            </div>
            <div data-testid={`ticket-fusion-${t.id}`} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
              <p className="mb-0.5 font-semibold text-slate-600">How the category was decided{t.fusionConsistency ? ` (${t.fusionConsistency})` : ""}</p>{t.fusionReason}
            </div>
            <div data-testid={`ticket-evidence-${t.id}`} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
              <p className="mb-0.5 font-semibold text-slate-600">Photo and location checks: {EVIDENCE_LABELS[t.evidenceStatus] || t.evidenceStatus}</p>
              {t.evidenceReason || "No concerns recorded."}{t.captureSource ? ` Photo source: ${t.captureSource.replace(/_/g, " ")}.` : ""}
            </div>
            <div data-testid={`ticket-duplicate-${t.id}`} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
              <p className="mb-0.5 font-semibold text-slate-600">Similar reports</p>{t.duplicateReason}
              {t.reports.length > 1 && (
                <ul className="mt-1 list-disc pl-4 text-slate-700" data-testid={`ticket-child-reports-${t.id}`}>
                  {t.reports.map((r) => <li key={r.reportId}>{r.reportId}{r.duplicateReason ? ` – ${r.duplicateReason}` : " – first report"}</li>)}
                </ul>
              )}
            </div>
            {t.reviewDecision && (
              <p data-testid={`ticket-review-decision-${t.id}`} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
                Review decision: {t.reviewDecision.decision === "dismissed" ? "dispute dismissed, priority kept" : "closed as invalid"}{t.reviewDecision.reason ? ` – ${t.reviewDecision.reason}` : ""}
              </p>
            )}
            <AdminActions ticket={t} onChanged={onChanged} exclude={[...(review && t.flaggedForReview ? REVIEW_ACTIONS : []), ...(closureTab && t.closure ? CLOSURE_ACTIONS : []), ...(closureTab ? DEMO_ACTIONS : []), ...(escalatedTab ? ESCALATED_ACTIONS : [])]} />
            <TicketActions ticket={t} candidates={candidates} onChanged={onChanged} />
          </div>
        )}
      </div>
    </li>
  );
}

const TILES = [
  { key: "new", label: "New / Unassigned", icon: ClipboardList, cls: "bg-[#E7F7EA]", ring: "border-[#07833F]", ic: "text-[#07833F]" },
  { key: "in-progress", label: "In Progress", icon: Wrench, cls: "bg-blue-50", ring: "border-blue-500", ic: "text-blue-700" },
  { key: "pending-closure", label: "Pending Closure", icon: Clock3, cls: "bg-amber-50", ring: "border-amber-500", ic: "text-amber-700" },
  { key: "escalated", label: "Needs a Decision", icon: Flag, cls: "bg-purple-50", ring: "border-purple-500", ic: "text-purple-700" },
];

export function AdminTabPage() {
  const { tab } = useParams();
  const { version } = useOutletContext();
  const { user } = useAuth();
  const [bump, setBump] = useState(0);
  const [openId, setOpenId] = useState(null);
  const data = useTickets(`${version}-${bump}`);
  const def = TAB_DEFS.find((t) => t.key === tab) || TAB_DEFS[0];
  const [flt, setFlt] = useState({ ward: "", priority: "", category: "", q: "" });
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) setBump((b) => b + 1); }, 15000);
    return () => clearInterval(id);
  }, []);
  const items = data?.items || [];
  const q = flt.q.trim().toLowerCase();
  const matches = (t) => !q || [t.id, t.placeName, t.ward, t.text, t.department, CATEGORY_LABELS[t.primaryCategory]].some((v) => (v || "").toLowerCase().includes(q));
  const list = items.filter((t) => inTab(def, t) && matches(t)
    && (!flt.ward || t.ward === flt.ward) && (!flt.priority || t.priority.level === flt.priority) && (!flt.category || t.primaryCategory === flt.category));
  const count = (d) => items.filter((t) => inTab(d, t)).length;
  const wards = [...new Set(items.map((t) => t.ward).filter(Boolean))].sort();
  const candidatesFor = (t) => items.filter((c) => c.id !== t.id && !c.status.startsWith("VERIFIED") && c.status !== "CLOSED_INVALID");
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

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="admin-tiles">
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
      {!data && <div data-testid="admin-list-loading" className="space-y-3">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-28 w-full rounded-2xl" />)}</div>}
      {data?.error && <p data-testid="admin-list-error" className="rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-900">We could not load tickets right now. Please refresh the page.</p>}
      <ul className="grid gap-3 lg:grid-cols-2" data-testid={`admin-tab-list-${def.key}`}>
        {list.map((t) => <TicketCard key={t.id} t={t} review={def.key === "review"} closureTab={def.key === "pending-closure"} escalatedTab={def.key === "escalated"} candidates={candidatesFor(t)} onOpen={setOpenId} onChanged={() => setBump((b) => b + 1)} />)}
      </ul>
      {data && !data.error && list.length === 0 && (
        <div data-testid="admin-tab-empty" className={`${cardCls} flex flex-col items-center gap-2 p-8 text-center text-slate-600`}>
          <Inbox className="h-8 w-8 text-slate-500" />
          <p className="font-semibold text-slate-800">Nothing here right now</p>
          <p className="text-sm">New tickets will show up here as citizens report issues.</p>
        </div>
      )}
      <TicketDetail open={!!openId} onClose={() => setOpenId(null)} mode="admin" id={openId} onChanged={() => setBump((b) => b + 1)} />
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
