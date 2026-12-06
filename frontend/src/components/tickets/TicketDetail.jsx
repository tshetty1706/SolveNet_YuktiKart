import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { Bell, Check, ChevronLeft, ChevronRight, Copy, ImageOff, Users } from "lucide-react";
import { api, errMsg, mediaSrc } from "@/lib/api";
import { CATEGORY_LABELS, SOURCE_NAMES, TIMELINE, flagText, timelineIndex } from "@/lib/civic";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AiWhy, MockAiBadge, PriorityBadge, SeededBadge, StatusChip } from "@/components/common/Badges";
import { MiniMap } from "@/components/report/LocationCheckCard";
import CameraCapture from "@/components/report/CameraCapture";
import { AdminActions } from "@/components/admin/AdminActions";
import { useConfig } from "@/lib/useConfig";
import { PriorityBreakdown } from "@/components/tickets/PriorityBreakdown";
import { VoteButtons } from "@/components/feed/VoteButtons";

function useDetail(mode, id, open, nonce) {
  const [st, setSt] = useState({ loading: true });
  useEffect(() => {
    if (!open || !id) return undefined;
    let alive = true;
    setSt({ loading: true });
    (async () => {
      try {
        if (mode === "feed") {
          const d = (await api.get(`/feed/${encodeURIComponent(id)}`)).data;
          if (alive) setSt({ ...d, notifications: [] });
        } else if (mode === "citizen") {
          const d = (await api.get(`/tracking/${encodeURIComponent(id)}`)).data;
          if (alive) setSt({ ...d });
        } else {
          const ticket = (await api.get(`/tickets/${id}`)).data;
          let report = null;
          try { report = (await api.get(`/reports/${ticket.reportIds[0]}`)).data; } catch { /* optional */ }
          let history = [];
          try { history = (await api.get("/audit", { params: { ticketId: id } })).data.items; } catch { /* optional */ }
          if (alive) setSt({ ticket, report, notifications: [], history });
        }
      } catch (e) {
        if (alive) setSt({ error: errMsg(e, "We could not load this issue right now. Please try again.") });
      }
    })();
    return () => { alive = false; };
  }, [mode, id, open, nonce]);
  return st;
}

function CopyId({ value }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); } catch { /* ignore */ }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button type="button" data-testid="detail-copy-id" onClick={copy}
      className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-slate-800">
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? "Copied" : "Copy"}
    </button>
  );
}

function Gallery({ ticket }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  let photos = (ticket.reports || []).filter((r) => r.photoUrl || r.photoLabel);
  if (!photos.length) photos = [{ reportId: ticket.id, photoUrl: ticket.mediaUrl, photoLabel: ticket.photoLabel }];
  const go = (n) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(photos.length - 1, n)) * el.clientWidth, behavior: "smooth" });
  };
  return (
    <div data-testid="detail-gallery" className="relative">
      <div ref={ref} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-2xl [scrollbar-width:none]">
        {photos.map((p) => (
          <div key={p.reportId} className="aspect-[4/3] w-full shrink-0 snap-center bg-slate-100">
            {p.photoUrl ? <img src={mediaSrc(p.photoUrl)} alt={`Photo for ${p.reportId}`} className="h-full w-full object-cover" />
              : <div className="grid h-full w-full place-items-center text-sm text-slate-500"><span className="flex flex-col items-center gap-1"><ImageOff className="h-6 w-6" />{p.photoLabel || "Photo not available"}</span></div>}
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" aria-label="Previous photo" data-testid="gallery-prev" onClick={() => go(i - 1)} className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" aria-label="Next photo" data-testid="gallery-next" onClick={() => go(i + 1)} className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronRight className="h-5 w-5" /></button>
          <p data-testid="gallery-counter" className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">Photo {i + 1} of {photos.length}</p>
        </>
      )}
    </div>
  );
}

function Timeline({ status, createdAt }) {
  if (status === "CLOSED_INVALID" || status === "MERGED") {
    return <p data-testid="detail-timeline-note" className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">{status === "MERGED" ? "This report was combined with a similar one." : "This report was closed as not valid."}</p>;
  }
  const at = timelineIndex(status);
  return (
    <ol data-testid="detail-timeline" className="grid grid-cols-4 gap-1">
      {TIMELINE.map((label, idx) => (
        <li key={label} data-testid={`timeline-step-${idx}`} data-done={idx <= at} className="text-center">
          <div className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${idx <= at ? "bg-[#1D4ED8] text-white" : "bg-slate-200 text-slate-500"}`}>
            {idx < at ? <Check className="h-4 w-4" /> : idx + 1}
          </div>
          <p className={`mt-1 text-xs font-semibold ${idx <= at ? "text-slate-900" : "text-slate-500"}`}>{label}</p>
          {idx === 0 && <p className="text-[11px] text-slate-500">{format(new Date(createdAt), "d MMM, h:mm a")}</p>}
        </li>
      ))}
    </ol>
  );
}

const Section = ({ title, children, testid }) => (
  <section data-testid={testid} className="mt-5">
    <h3 className="mb-2 text-sm font-bold text-slate-700">{title}</h3>
    {children}
  </section>
);

function Body({ mode, st, onChanged }) {
  const { ticket: t, report: r, notifications = [], history = [] } = st;
  const trackingId = mode === "citizen" ? r?.id || t.reportIds[0] : t.id;
  const feed = mode === "feed";
  const flags = [...new Set([...(t.evidenceFlags || []), ...(t.evidenceStatus === "REVIEW_REQUIRED" ? ["REVIEW_REQUIRED"] : [])])];
  const others = t.reportCount - 1;
  const acc = r?.locationAccuracyM;
  const place = r?.placeName || t.placeName;
  const source = r?.locationSource;
  return (
    <div className="px-5 pb-8 pt-2" data-testid="ticket-detail-body">
      <p className="text-xs font-semibold text-slate-500">{feed ? "Issue ID" : "Tracking ID"}</p>
      <div className="flex flex-wrap items-center gap-3">
        <span data-testid="detail-tracking-id" className="text-2xl font-extrabold text-slate-900">{trackingId}</span>
        <CopyId value={trackingId} />
      </div>
      {mode === "citizen" && <p className="text-xs text-slate-500">Ticket {t.id}</p>}
      {feed && <p data-testid="detail-feed-distance" className="text-sm text-slate-600">Reported by a neighbour · about {t.distanceM} m from your home pin</p>}
      {feed && (t.mine || t.myVote) && <div className="mt-2"><VoteButtons ticketId={t.id} channel="feed" phase={t.phase} mine={t.mine} myVote={t.myVote} testid="detail-vote" /></div>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusChip status={t.status} friendly />
        <PriorityBadge level={t.priority.level} total={t.priority.total} forced={t.priority.safetyForced} />
        {t.mock && <MockAiBadge />}
        {t.seeded && <SeededBadge />}
      </div>

      <div className="mt-4"><Gallery ticket={t} /></div>

      <Section title="Priority" testid="detail-priority">
        <PriorityBreakdown ticket={t} defaultOpen />
      </Section>

      <Section title="Progress" testid="detail-progress"><Timeline status={t.status} createdAt={t.createdAt} /></Section>

      <Section title="What was reported" testid="detail-what">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm text-slate-800">
          <p data-testid="detail-category" className="text-base font-bold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]}</p>
          <p data-testid="detail-description" className="mt-1">{t.text || "No description was added."}</p>
          <p data-testid="detail-time" className="mt-2 text-xs text-slate-500">Reported {format(new Date(t.createdAt), "d MMM yyyy, h:mm a")} ({formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })})</p>
          <p data-testid="detail-others" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
            <Users className="h-3.5 w-3.5" />
            {others > 0 ? `${others} other${others > 1 ? "s" : ""} reported this` : "Only one report so far"}
          </p>
        </div>
      </Section>

      <Section title="Location" testid="detail-location">
        <p data-testid="detail-location-line" className="text-sm text-slate-800">
          Reported at {place}{acc != null ? ` · GPS accuracy about ${Math.round(acc)} m` : ""}{source ? ` · source ${SOURCE_NAMES[source] || source}` : ""}
        </p>
        <MiniMap lat={t.lat} lng={t.lng} accuracy={source === "pin" ? 0 : acc} />
      </Section>

      <Section title="Where it goes" testid="detail-routing">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm text-slate-800">
          <p data-testid="detail-ward"><span className="font-semibold">Ward:</span> {t.ward || "Outside our wards (manual selection)"}</p>
          <p data-testid="detail-nearest-place"><span className="font-semibold">Nearest place:</span> {t.nearestPoi ? `${t.nearestPoi.name} (${t.nearestPoi.type}, about ${t.nearestPoi.distanceM} m away)` : "No school, hospital, station or market within 100 m"}</p>
          <p data-testid="detail-department"><span className="font-semibold">Department:</span> {t.department}</p>
          <p data-testid="detail-routing-reason" className="mt-2 text-xs text-slate-600">{t.routingReason} {t.wardReason}</p>
        </div>
      </Section>

      <Section title="Why this is shown this way" testid="detail-why">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm text-slate-800">
          <p data-testid="detail-fusion-reason">{t.fusionReason}</p>
          {flags.length > 0 && (
            <div data-testid="detail-flags" className="mt-2 flex flex-wrap gap-1.5">
              {flags.map((f) => <span key={f} className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">{flagText(f)}</span>)}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-600">{t.duplicateReason}</p>
        </div>
        {mode === "admin" && t.aiWhy && <div className="mt-2"><AiWhy text={t.aiWhy} mock={t.mock} seeded={t.seeded} /></div>}
      </Section>

      {mode === "citizen" && t.status === "NEEDS_EVIDENCE" && <AddEvidence ticket={t} reportId={trackingId} onDone={onChanged} />}

      {mode === "citizen" && (
        <Section title="Updates for you" testid="detail-notifications">
          {notifications.length === 0 && <p className="text-sm text-slate-600">No updates yet.</p>}
          <ul className="space-y-2">
            {notifications.map((n) => (
              <li key={n.id} className="flex gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 text-sm">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                <span><span className="block text-slate-900">{n.payload?.text}</span><span className="text-xs text-slate-500">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</span></span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {mode === "admin" && (
        <>
          <Section title="Actions" testid="detail-actions"><AdminActions ticket={t} onChanged={onChanged} /></Section>
          <Section title="History" testid="detail-history"><History items={history} /></Section>
        </>
      )}
    </div>
  );
}

const ACTION_TEXT = {
  ticket_confirmed: "Confirmed", ticket_rejected: "Rejected", evidence_requested: "More information requested", evidence_added: "Reporter added more information",
  ticket_transferred: "Transferred department", ticket_referred_external: "Referred to external agency", worker_assigned: "Worker assigned",
  worker_reassigned: "Worker reassigned", mapping_error_flagged: "Routing mismatch flagged", ticket_merged: "Tickets merged", ticket_split: "Report split off",
  ticket_kept_separate: "Kept separate", ticket_created: "Ticket created", report_merged_into_ticket: "Report added", demo_seed: "Demo data loaded",
  hidden_from_feed: "Hidden from feed", flagged_for_review: "Flagged for review by neighbour votes", review_dismissed: "Dispute dismissed, priority kept",
  review_closed_invalid: "Closed as invalid after review", closure_submitted: "Closure photo submitted by worker",
  closure_approved: "Closure approved, community verification started", closure_rejected: "Closure rejected, sent back to worker",
  final_status_decided: "Final status decided after the closure window", closure_accepted: "Closure accepted by an admin", ticket_reopened: "Reopened, sent back to worker", demo_fast_forward: "Demo: closure window fast-forwarded",
};

const fmtVal = (v) => (v === true ? "yes" : v === false ? "no" : v ?? "none");

function History({ items }) {
  if (!items.length) return <p data-testid="history-empty" className="text-sm text-slate-600">No history yet.</p>;
  return (
    <ul data-testid="history-list" className="space-y-2">
      {items.map((a, i) => {
        const o = a.oldValue || {}; const n = a.newValue || {};
        const change = [["status", "Status"], ["department", "Department"], ["assignedWorkerId", "Worker"], ["flaggedForReview", "Flagged"], ["hiddenFromFeed", "Hidden from feed"]]
          .filter(([k]) => o[k] !== undefined && n[k] !== undefined && o[k] !== n[k]).map(([k, l]) => `${l}: ${fmtVal(o[k])} → ${fmtVal(n[k])}`).join(" · ");
        return (
          <li key={`${a.ts}-${i}`} data-testid={`history-item-${a.action}`} className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs text-slate-800">
            <p className="font-semibold text-slate-900">{ACTION_TEXT[a.action] || a.action.replace(/_/g, " ")}</p>
            <p className="text-slate-500">{a.actorName} ({a.role}) · {format(new Date(a.ts), "d MMM yyyy, h:mm a")}</p>
            {change && <p className="mt-0.5">{change}</p>}
            {a.reason && <p className="mt-0.5 text-slate-600">Reason: {a.reason}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function AddEvidence({ ticket: t, reportId, onDone }) {
  const cfg = useConfig();
  const [blob, setBlob] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      if (blob) fd.append("photo", blob, "evidence.jpg");
      fd.append("text", text);
      await api.post(`/tracking/${encodeURIComponent(reportId)}/evidence`, fd);
      toast.success("Thank you. Your extra information was added.");
      onDone?.();
    } catch (e) {
      toast.error(errMsg(e, "We could not add that right now. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="We need a little more information" testid="detail-add-evidence">
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-900">
        <p data-testid="evidence-request-note" className="font-semibold">{t.evidenceRequest?.note || "An officer asked for one more photo or note."}</p>
        <div className="mt-3">
          {blob ? (
            <p data-testid="evidence-photo-ready" className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <Check className="h-4 w-4" /> Photo ready <button type="button" onClick={() => setBlob(null)} className="underline">Retake</button>
            </p>
          ) : <CameraCapture onCapture={(b) => setBlob(b)} allowGallery={!!cfg?.ALLOW_GALLERY_UPLOAD} />}
        </div>
        <textarea data-testid="evidence-text-input" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500}
          placeholder="Add a short note (optional if you add a photo)" className="mt-3 w-full rounded-lg border-2 border-slate-300 bg-white p-3 text-base" />
        <button type="button" data-testid="evidence-submit-button" onClick={send} disabled={busy || (!blob && !text.trim())}
          className="mt-3 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 text-base font-semibold text-white disabled:opacity-60">
          {busy ? "Sending…" : "Send more information"}
        </button>
      </div>
    </Section>
  );
}

function Loading() {
  return (
    <div data-testid="detail-loading" className="space-y-3 px-5 pb-8 pt-4">
      <Skeleton className="h-8 w-40" /><Skeleton className="h-6 w-2/3" />
      <Skeleton className="aspect-[4/3] w-full rounded-2xl" /><Skeleton className="h-16 w-full" /><Skeleton className="h-24 w-full" />
    </div>
  );
}

export default function TicketDetail({ open, onClose, mode, id, onChanged }) {
  const [nonce, setNonce] = useState(0);
  const st = useDetail(mode, id, open, nonce);
  const refresh = () => { setNonce((n) => n + 1); onChanged?.(); };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="ticket-detail-dialog"
        className="max-h-[100dvh] gap-0 overflow-y-auto bg-[#F8FAFC] p-0 max-sm:left-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-w-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-white/95 px-5 py-4 backdrop-blur">
          <DialogTitle className="text-lg font-bold text-slate-900">Issue details</DialogTitle>
          <DialogDescription className="sr-only">Status, photos, location and reasons for this issue.</DialogDescription>
        </div>
        {st.loading && <Loading />}
        {st.error && <p data-testid="detail-error" className="m-5 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-900">{st.error}</p>}
        {st.ticket && <Body mode={mode} st={st} onChanged={refresh} />}
      </DialogContent>
    </Dialog>
  );
}
