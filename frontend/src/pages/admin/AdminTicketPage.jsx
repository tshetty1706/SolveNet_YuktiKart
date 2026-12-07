import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowLeft, SearchX } from "lucide-react";
import { api, mediaSrc } from "@/lib/api";
import { CATEGORY_LABELS, SOURCE_NAMES, flagText } from "@/lib/civic";
import { MockAiBadge, PriorityBadge, StatusChip } from "@/components/common/Badges";
import { MiniMap } from "@/components/report/LocationCheckCard";
import { PhotoPlaceholder } from "@/components/common/Placeholders";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminActions, CLOSURE_ACTIONS, DEMO_ACTIONS, ESCALATED_ACTIONS, REVIEW_ACTIONS } from "@/components/admin/AdminActions";
import { TicketActions } from "@/components/admin/TicketActions";
import { ClosurePanel, EscalatedPanel, ReviewPanel, VerifyPanel } from "@/components/admin/StatusPanels";
import { CopyId, Gallery, History } from "@/components/tickets/ticketParts";

const card = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const ESCALATED = ["DISPUTED", "REJECTED", "INCONCLUSIVE"];

const Shot = ({ url, label, title, testid }) => (
  <figure className="min-w-0 flex-1">
    {url ? <img src={mediaSrc(url)} alt={title} data-testid={testid} className="aspect-[4/3] w-full rounded-xl object-cover" />
      : <PhotoPlaceholder label={label || "No photo"} className="aspect-[4/3] w-full !p-1 text-[9px]" />}
    <figcaption className="mt-1 text-xs font-semibold text-slate-700">{title}</figcaption>
  </figure>
);

const Row = ({ label, children, testid }) => (
  <p data-testid={testid} className="text-sm text-slate-800"><span className="font-semibold text-slate-600">{label}: </span>{children}</p>
);

function useAdminTicket(id) {
  const [st, setSt] = useState({ loading: true });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const all = (await api.get("/tickets", { params: { include_merged: true } })).data.items;
        const ticket = all.find((x) => x.id === id);
        if (!ticket) return alive && setSt({ missing: true });
        let report = null, history = [], worker = null;
        try { report = (await api.get(`/reports/${ticket.reportIds[0]}`)).data; } catch { /* optional */ }
        try { history = (await api.get("/audit", { params: { ticketId: id } })).data.items; } catch { /* optional */ }
        if (ticket.assignedWorkerId) {
          try { worker = (await api.get("/workers", { params: { ward: ticket.ward, department: ticket.department } })).data.items.find((w) => w.id === ticket.assignedWorkerId) || null; } catch { /* optional */ }
        }
        const candidates = all.filter((c) => c.id !== id && !c.status.startsWith("VERIFIED") && c.status !== "CLOSED_INVALID");
        if (alive) setSt({ ticket, report, history, worker, candidates });
      } catch {
        if (alive) setSt({ missing: true });
      }
    })();
    return () => { alive = false; };
  }, [id, nonce]);
  return [st, useCallback(() => setNonce((n) => n + 1), [])];
}

export default function AdminTicketPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const [st, reload] = useAdminTicket(id);
  const back = () => nav(loc.state?.from || "/admin/new");
  const backBtn = (
    <button type="button" data-testid="admin-ticket-back" onClick={back} className="mb-3 inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-[#E7F7EA]">
      <ArrowLeft className="h-4 w-4" /> Back
    </button>
  );
  if (st.loading) return <div data-testid="admin-ticket-loading">{backBtn}<Skeleton className="h-64 w-full rounded-2xl" /></div>;
  if (st.missing) {
    return (
      <div data-testid="admin-ticket-missing">
        {backBtn}
        <div className={`${card} flex flex-col items-center gap-2 p-8 text-center`}>
          <SearchX className="h-9 w-9 text-slate-500" />
          <p className="text-lg font-bold text-[#0F172A]">We could not find ticket {id}</p>
          <p className="text-sm text-[#475569]">It may be outside your area, or it was merged, removed or never existed.</p>
        </div>
      </div>
    );
  }
  const { ticket: t, report: r, history, worker, candidates } = st;
  const flags = [...new Set([...(t.evidenceFlags || []), ...(t.evidenceStatus === "REVIEW_REQUIRED" ? ["REVIEW_REQUIRED"] : [])])];
  const vs = t.voteSummary || {};
  const before = t.reports?.[0]?.photoUrl || t.mediaUrl;
  const poi = t.nearestPoi ? `${t.nearestPoi.name} (${t.nearestPoi.type}), about ${t.nearestPoi.distanceM} m away` : "No school, hospital, station or market within 100 m";
  const isReview = !!t.flaggedForReview;
  const isClosure = !!t.closure && t.status === "PENDING_CLOSURE_APPROVAL";
  const isVerify = t.status === "PENDING_VERIFICATION";
  const isEscalated = ESCALATED.includes(t.status);
  const exclude = [...(isReview ? REVIEW_ACTIONS : []), ...(t.closure ? CLOSURE_ACTIONS : []), ...(isVerify ? DEMO_ACTIONS : []), ...(isEscalated ? ESCALATED_ACTIONS : [])];
  const acc = r?.locationAccuracyM;
  const source = r?.locationSource;
  const panelCls = `${card} overflow-hidden`;

  return (
    <div data-testid="admin-ticket-page" className="space-y-4">
      {backBtn}
      <section className={`${card} p-4`} data-testid="admin-ticket-header">
        <div className="flex flex-wrap items-center gap-3">
          <span data-testid="detail-tracking-id" className="text-2xl font-extrabold text-[#0F172A]">{t.id}</span>
          <CopyId value={t.id} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusChip status={t.status} />
          <PriorityBadge level={t.priority.level} total={t.priority.total} priority={t.priority} />
          {t.mock && <MockAiBadge />}
          {t.seeded && <span data-testid="sample-data-tag" className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Sample data</span>}
          {t.hiddenFromFeed && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">Hidden from feed</span>}
          {t.flaggedForReview && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900">Flagged for review</span>}
          {t.possibleDuplicateOf && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Possible duplicate of {t.possibleDuplicateOf}</span>}
        </div>
        {flags.length > 0 && (
          <div data-testid="detail-flags" className="mt-2 flex flex-wrap gap-1.5">
            {flags.map((f) => <span key={f} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{flagText(f)}</span>)}
          </div>
        )}
      </section>

      <section className={`${card} p-4`} data-testid="detail-photos">
        <h2 className="mb-2 text-sm font-bold text-slate-700">Photos</h2>
        {t.closure?.photoUrl || t.closure?.photoLabel ? (
          <div className="flex gap-2">
            <Shot url={before} label={t.photoLabel} title="Before" testid={`detail-before-${t.id}`} />
            <Shot url={t.closure.photoUrl} label={t.closure.photoLabel} title="After" testid={`detail-after-${t.id}`} />
          </div>
        ) : <Gallery ticket={t} />}
      </section>

      <section className={`${card} space-y-1.5 p-4`} data-testid="detail-what">
        <p data-testid="detail-category" className="text-lg font-bold text-[#0F172A]">{CATEGORY_LABELS[t.primaryCategory]}</p>
        <p data-testid="detail-description" className="text-sm text-slate-800">{t.text || "No description was added."}</p>
        <Row label="Reports" testid="detail-others">{t.reportCount}</Row>
        <Row label="Neighbour votes" testid="detail-votes">{vs.confirms || 0} confirm · {vs.fakes || 0} not present · {vs.cannotVerify || 0} cannot verify</Row>
        <Row label="Nearest place" testid="detail-nearest-place">{poi}</Row>
        <Row label="Department" testid="detail-department">{t.department}</Row>
        <Row label="Ward" testid="detail-ward">{t.ward || "Outside our wards"}</Row>
        <Row label="Reported" testid="detail-time">{format(new Date(t.createdAt), "d MMM yyyy, h:mm a")} ({formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })})</Row>
      </section>

      {(isReview || isClosure || isVerify || isEscalated) && (
        <section className={panelCls} data-testid="detail-status-panel">
          {isReview && <ReviewPanel t={t} onChanged={reload} />}
          {isClosure && <ClosurePanel t={t} onChanged={reload} />}
          {isVerify && <VerifyPanel t={t} onChanged={reload} />}
          {isEscalated && <EscalatedPanel t={t} onChanged={reload} />}
        </section>
      )}

      <section className={`${card} p-4`} data-testid="detail-actions">
        <h2 className="text-sm font-bold text-slate-700">{t.status === "IN_PROGRESS" ? "Worker and actions" : "Actions"}</h2>
        {t.assignedWorkerId && <Row label="Assigned worker" testid="detail-worker">{worker?.name || t.assignedWorkerId}</Row>}
        <AdminActions ticket={t} onChanged={reload} exclude={exclude} />
        <TicketActions ticket={t} candidates={candidates} onChanged={reload} />
      </section>

      <section className={`${card} space-y-2 p-4`} data-testid="detail-location">
        <h2 className="text-sm font-bold text-slate-700">Location</h2>
        <p data-testid="detail-location-line" className="text-sm text-slate-800">
          {r?.placeName || t.placeName}{acc != null ? ` · GPS accuracy about ${Math.round(acc)} m` : ""}{source ? ` · location from ${SOURCE_NAMES[source] || source}` : ""}
        </p>
        <MiniMap lat={t.lat} lng={t.lng} accuracy={source === "pin" ? 0 : acc} />
      </section>

      {history?.length > 0 && (
        <section className={`${card} p-4`} data-testid="detail-history">
          <h2 className="mb-2 text-sm font-bold text-slate-700">History</h2>
          <History items={history} />
        </section>
      )}
    </div>
  );
}
