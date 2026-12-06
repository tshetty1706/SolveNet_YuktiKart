import { useState } from "react";
import { toast } from "sonner";
import { GitBranch, GitMerge, Loader2, SplitSquareHorizontal } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { CATEGORY_LABELS } from "@/lib/civic";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fieldCls, primaryBtn } from "@/components/common/ui-bits";

const smallBtn = "inline-flex h-12 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50";

export function TicketActions({ ticket, candidates, onChanged }) {
  const [mode, setMode] = useState(null);
  const [target, setTarget] = useState("");
  const [reportId, setReportId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const id = ticket.id;
  const reps = ticket.reports.filter((r) => !r.extra);
  const splittable = reps.length > 1;
  const close = () => { setMode(null); setReason(""); setTarget(""); setReportId(""); };
  const reasonOk = reason.trim().length >= 3;

  const submit = async () => {
    setBusy(true);
    try {
      if (mode === "keep") {
        await api.post(`/tickets/${id}/keep-separate`, { reason });
        toast.success(`${id} kept as a separate ticket`);
      } else if (mode === "merge") {
        await api.post(`/tickets/${id}/merge`, { targetId: target, reason });
        toast.success(`${id} merged into ${target}`);
      } else {
        const r = (await api.post(`/tickets/${id}/split`, { reportId, reason })).data;
        toast.success(`Report split into new ticket ${r.created.id}`);
      }
      close();
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "Action failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" data-testid={`merge-button-${id}`} onClick={() => setMode("merge")} className={smallBtn}><GitMerge className="h-4 w-4" /> Merge</button>
      {ticket.possibleDuplicateOf && (
        <button type="button" data-testid={`keep-separate-button-${id}`} onClick={() => setMode("keep")} className={smallBtn}>
          <SplitSquareHorizontal className="h-4 w-4" /> Keep separate
        </button>
      )}
      <button type="button" data-testid={`split-button-${id}`} disabled={!splittable} onClick={() => setMode("split")} className={`${smallBtn} disabled:opacity-50`}
        title={splittable ? "" : "Only one stored report"}><GitBranch className="h-4 w-4" /> Split</button>
      <Dialog open={!!mode} onOpenChange={(o) => !o && close()}>
        <DialogContent data-testid={`ticket-action-dialog-${id}`}>
          <DialogHeader>
            <DialogTitle>{mode === "merge" ? `Merge ${id} into another ticket` : mode === "keep" ? `Keep ${id} separate from ${ticket.possibleDuplicateOf}` : `Split a report out of ${id}`}</DialogTitle>
            <DialogDescription>
              {mode === "merge" ? "All reports of this ticket move to the chosen ticket. Nothing is deleted." : mode === "keep" ? "The possible-duplicate flag is cleared and both tickets stay open." : "The chosen report becomes its own new ticket. Nothing is deleted."} A reason is required and is saved in the audit log.
            </DialogDescription>
          </DialogHeader>
          {mode === "keep" ? null : mode === "merge" ? (
            <select data-testid="merge-target-select" value={target} onChange={(e) => setTarget(e.target.value)} className={`${fieldCls} h-12`}>
              <option value="">Choose the ticket to keep…</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.id} · {CATEGORY_LABELS[c.primaryCategory]} · {c.placeName}</option>)}
            </select>
          ) : (
            <select data-testid="split-report-select" value={reportId} onChange={(e) => setReportId(e.target.value)} className={`${fieldCls} h-12`}>
              <option value="">Choose the report to split off…</option>
              {reps.map((r) => <option key={r.reportId} value={r.reportId}>{r.reportId}{r.duplicateReason ? ` · ${r.duplicateReason}` : ""}</option>)}
            </select>
          )}
          <textarea data-testid="action-reason-input" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500}
            placeholder="Reason (required)" className={`${fieldCls} h-auto py-3`} />
          <DialogFooter>
            <button type="button" data-testid="action-confirm-button" onClick={submit}
              disabled={busy || !reasonOk || (mode === "merge" ? !target : mode === "split" ? !reportId : false)} className={`${primaryBtn} disabled:opacity-50`}>
              {busy && <Loader2 className="h-5 w-5 animate-spin" />} {mode === "merge" ? "Merge tickets" : mode === "keep" ? "Keep separate" : "Split report"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
