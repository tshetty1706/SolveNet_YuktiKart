import { useRef, useState } from "react";
import { format } from "date-fns";
import { Check, ChevronLeft, ChevronRight, Copy, ImageOff } from "lucide-react";
import { mediaSrc } from "@/lib/api";
import { TIMELINE, timelineIndex } from "@/lib/civic";

export function CopyId({ value }) {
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

export function Gallery({ ticket }) {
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

export function Timeline({ status, createdAt }) {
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

export const ACTION_TEXT = {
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

export function History({ items }) {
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

