import { useEffect, useState } from "react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { Bell, Check, Users } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { CATEGORY_LABELS, SOURCE_NAMES, flagText } from "@/lib/civic";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { MockAiBadge, PriorityBadge, SeededBadge, StatusChip } from "@/components/common/Badges";
import { MiniMap } from "@/components/report/LocationCheckCard";
import CameraCapture from "@/components/report/CameraCapture";
import { useConfig } from "@/lib/useConfig";
import { PriorityBreakdown } from "@/components/tickets/PriorityBreakdown";
import { VoteButtons } from "@/components/feed/VoteButtons";
import { AdminBody } from "@/components/tickets/AdminBody";
import { CopyId, Gallery, Timeline } from "@/components/tickets/ticketParts";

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
          let closure = null;
          try { closure = (await api.get(`/tickets/${id}/closure`)).data.closure; } catch { /* optional */ }
          if (alive) setSt({ ticket, report, notifications: [], history, closure });
        }
      } catch (e) {
        if (alive) setSt({ error: errMsg(e, "We could not load this issue right now. Please try again.") });
      }
    })();
    return () => { alive = false; };
  }, [mode, id, open, nonce]);
  return st;
}

const Section = ({ title, children, testid }) => (
  <section data-testid={testid} className="mt-5">
    <h3 className="mb-2 text-sm font-bold text-slate-700">{title}</h3>
    {children}
  </section>
);

function Body({ mode, st, onChanged }) {
  if (mode === "admin") return <AdminBody st={st} onChanged={onChanged} />;
  const { ticket: t, report: r, notifications = [] } = st;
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
        <PriorityBadge level={t.priority.level} total={t.priority.total} priority={t.priority} />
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

    </div>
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
        className={`${mode === "admin" ? "" : "theme-green"} max-h-[100dvh] gap-0 overflow-y-auto bg-[#F8FAFC] p-0 max-sm:left-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:w-screen max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-w-2xl sm:rounded-2xl`}>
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
