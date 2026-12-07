import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRightLeft, Ban, ChevronDown, Camera, CheckCircle2, ExternalLink, EyeOff, FastForward, Gavel, Loader2, RotateCcw, ShieldCheck, UserCheck, UserCog } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { DEPARTMENTS } from "@/lib/civic";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { fieldCls, primaryBtn } from "@/components/common/ui-bits";

const btn = "inline-flex h-12 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const DEFS = {
  confirm: { label: "Confirm", icon: CheckCircle2 },
  reject: { label: "Reject", icon: Ban, title: "Reject this report", min: 3, hint: "Why is it not valid? The reporter is told this reason." },
  "request-evidence": { label: "Ask for more information", icon: Camera, title: "Ask the reporter for more information", min: 3, hint: "What should the reporter add? They see this message." },
  transfer: { label: "Transfer department", icon: ArrowRightLeft, title: "Transfer to another department", min: 5, hint: "Why does it belong to another department? (at least 5 characters)" },
  "refer-external": { label: "Refer to external agency", icon: ExternalLink, title: "Refer to an external agency", min: 3, hint: "Which agency and why?" },
  assign: { label: "Assign worker", icon: UserCheck, title: "Assign a worker" },
  reassign: { label: "Reassign worker", icon: UserCog, title: "Reassign to another worker", min: 3, hint: "Why is the worker being changed?" },
  "hide-from-feed": { label: "Hide from feed", icon: EyeOff, title: "Hide from the nearby feed", min: 3, hint: "Why hide it? For example: faces or number plates are visible." },
  "review-dismiss": { label: "Dismiss dispute & retain priority", icon: ShieldCheck, path: "review/dismiss", title: "Dismiss the dispute and keep the priority", hint: "Optional note for the audit log" },
  "review-close-invalid": { label: "Close as invalid", icon: Ban, path: "review/close-invalid", title: "Close as invalid", min: 3, hint: "Why is this report not valid? (required)" },
};
DEFS["closure-approve"] = { label: "Approve closure", icon: CheckCircle2, path: "closure/approve", direct: true };
DEFS["closure-reject"] = { label: "Reject closure", icon: Ban, path: "closure/reject", title: "Reject the closure", min: 3, hint: "What is still wrong? The worker sees this note." };
DEFS["accept-closure"] = { label: "Accept closure", icon: CheckCircle2, path: "closure/accept", title: "Accept the closure as fixed", hint: "Optional note for the audit log" };
DEFS.reopen = { label: "Reopen", icon: RotateCcw, title: "Reopen and send the worker back", min: 3, hint: "What must the worker fix? (required)" };
DEFS["demo-fast-forward"] = { label: "Demo: fast-forward 7 days", icon: FastForward, path: "demo/fast-forward", direct: true };
DEFS["demo-finalize"] = { label: "Demo: finalize now", icon: Gavel, path: "demo/finalize", direct: true };
export const ESCALATED_ACTIONS = ["accept-closure", "reopen"];
export const DEMO_ACTIONS = ["demo-fast-forward", "demo-finalize"];
export const CLOSURE_ACTIONS = ["closure-approve", "closure-reject"];
export const REVIEW_ACTIONS = ["review-dismiss", "review-close-invalid"];

export function AdminActions({ ticket: t, onChanged, only, exclude = [], main }) {
  const [mode, setMode] = useState(null);
  const [reason, setReason] = useState("");
  const [dept, setDept] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [workers, setWorkers] = useState([]);
  const [busy, setBusy] = useState(false);
  const def = DEFS[mode] || {};
  const needsWorker = mode === "assign" || mode === "reassign";

  useEffect(() => {
    if (!needsWorker) return;
    api.get("/workers", { params: { ward: t.ward, department: t.department } }).then((r) => setWorkers(r.data.items)).catch(() => setWorkers([]));
  }, [needsWorker, t.ward, t.department]);

  const close = () => { setMode(null); setReason(""); setDept(""); setWorkerId(""); };
  const run = async (action, body = {}) => {
    setBusy(true);
    try {
      const r = (await api.post(`/tickets/${t.id}/${DEFS[action].path || action}`, body)).data;
      toast.success(`${t.id}: ${DEFS[action].label} done`);
      if (r.mappingError?.flagged) {
        toast.warning(`Routing mismatch ${r.mappingError.originalDepartment} → ${r.mappingError.correctDepartment} has now happened ${r.mappingError.count} times and is flagged for review.`);
      }
      close();
      onChanged?.();
    } catch (e) {
      toast.error(errMsg(e, "Action failed."));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => run(mode, mode === "transfer" ? { department: dept, reason } : needsWorker ? { workerId, ...(mode === "reassign" ? { reason } : {}) } : { reason });
  const shown = (t.actions || []).filter((a) => DEFS[a] && (only ? only.includes(a) : !exclude.includes(a)));
  const ready = (def.min ? reason.trim().length >= def.min : true) && (mode === "transfer" ? !!dept : true) && (needsWorker ? !!workerId : true);

  const start = (a) => (a === "confirm" || DEFS[a].direct ? run(a) : setMode(a));
  const mainShown = main ? shown.filter((a) => main.includes(a)) : [];
  const moreShown = main ? shown.filter((a) => !main.includes(a)) : [];
  return (
    <div data-testid={`admin-actions-${t.id}`} className="mt-3">
      {main && (
        <div className="flex flex-wrap gap-2">
          {mainShown.map((a, i) => {
            const Icon = DEFS[a].icon;
            return (
              <button key={a} type="button" data-testid={`action-${a}-${t.id}`} disabled={busy} onClick={() => start(a)}
                className={`inline-flex h-14 min-w-[120px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-base font-bold disabled:opacity-50 ${i === 0 ? "border-[#1D4ED8] bg-[#1D4ED8] text-white hover:bg-[#1E3A8A]" : "border-[#CBD5E1] bg-white text-slate-900 hover:bg-slate-50"}`}>
                <Icon className="h-5 w-5" /> {DEFS[a].label}
              </button>
            );
          })}
          {moreShown.length > 0 && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button type="button" data-testid={`actions-more-${t.id}`} disabled={busy}
                  className="inline-flex h-14 min-w-[120px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-base font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-50">
                  More actions <ChevronDown className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {moreShown.map((a) => {
                  const Icon = DEFS[a].icon;
                  return (
                    <DropdownMenuItem key={a} data-testid={`action-${a}-${t.id}`} disabled={busy} onSelect={() => start(a)} className="min-h-[44px] gap-2 text-sm font-semibold">
                      <Icon className="h-4 w-4" /> {DEFS[a].label}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!shown.length && <p className="text-xs text-slate-500">No admin actions are available for this status.</p>}
        </div>
      )}
      <div className={main ? "hidden" : "flex flex-wrap gap-2"}>
        {!main && shown.map((a) => {
          const Icon = DEFS[a].icon;
          return (
            <button key={a} type="button" data-testid={`action-${a}-${t.id}`} disabled={busy}
              onClick={() => (a === "confirm" || DEFS[a].direct ? run(a) : setMode(a))} className={btn}>
              <Icon className="h-4 w-4" /> {DEFS[a].label}
            </button>
          );
        })}
        {!shown.length && <p className="text-xs text-slate-500">No admin actions are available for this status.</p>}
      </div>
      <Dialog open={!!mode} onOpenChange={(o) => !o && close()}>
        <DialogContent data-testid={`admin-action-dialog-${t.id}`}>
          <DialogHeader>
            <DialogTitle>{def.title} · {t.id}</DialogTitle>
            <DialogDescription>Every action is saved in the audit log.</DialogDescription>
          </DialogHeader>
          {mode === "transfer" && (
            <select data-testid="transfer-department-select" value={dept} onChange={(e) => setDept(e.target.value)} className={`${fieldCls} h-12`}>
              <option value="">Choose the new department…</option>
              {DEPARTMENTS.filter((d) => d !== t.department).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          )}
          {needsWorker && (
            <>
              <select data-testid="worker-select" value={workerId} onChange={(e) => setWorkerId(e.target.value)} className={`${fieldCls} h-12`}>
                <option value="">Choose a worker in {t.ward} · {t.department}…</option>
                {workers.filter((w) => w.id !== t.assignedWorkerId).map((w) => (
                  <option key={w.id} value={w.id}>{w.name} ({w.activeTasks} active {w.activeTasks === 1 ? "task" : "tasks"})</option>
                ))}
              </select>
              {workers.length === 0 && <p className="text-xs text-slate-500">No workers found for this ward and department.</p>}
            </>
          )}
          {mode !== "assign" && (
            <textarea data-testid="admin-action-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500}
              placeholder={def.hint} className={`${fieldCls} h-auto py-3`} />
          )}
          <DialogFooter>
            <button type="button" data-testid="admin-action-submit" onClick={submit} disabled={busy || !ready} className={primaryBtn}>
              {busy && <Loader2 className="h-5 w-5 animate-spin" />} {def.label}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
