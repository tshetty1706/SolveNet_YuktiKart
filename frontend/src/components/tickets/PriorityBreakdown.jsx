import { useState } from "react";
import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { differenceInCalendarDays } from "date-fns";
import { useT } from "@/lib/i18n";

const OPEN_ENDED = (s) => s.startsWith("VERIFIED") || s === "CLOSED_INVALID" || s === "MERGED";

export function PriorityBreakdown({ ticket: t, defaultOpen = false, title = "Priority breakdown" }) {
  const { t: tr } = useT();
  const [open, setOpen] = useState(defaultOpen);
  const p = t.priority;
  if (p.total == null) return null;
  const days = differenceInCalendarDays(new Date(), new Date(t.createdAt));
  return (
    <div data-testid={`priority-breakdown-${t.id}`}>
      <button type="button" data-testid={`priority-toggle-${t.id}`} onClick={() => setOpen((o) => !o)}
        className="flex h-12 w-full items-center justify-between text-sm font-semibold text-[#1D4ED8]">
        <span>{title}</span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <div data-testid={`priority-body-${t.id}`} className="space-y-2 pb-3">
          {p.safetyRule && (
            <p data-testid={`priority-safety-${t.id}`} className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> {tr("pri.markedBecause", { reason: p.reason })}
            </p>
          )}
          <ul className="space-y-1.5">
            {p.breakdown.map((b) => (
              <li key={b.part} data-testid={`priority-part-${b.part}-${t.id}`} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-800">
                <p className="flex justify-between font-semibold text-slate-700"><span>{b.part} · {b.label}</span><span>{b.points}/{b.max}</span></p>
                <p className="mt-0.5">{b.reason}</p>
              </li>
            ))}
          </ul>
          <p data-testid={`priority-total-${t.id}`} className="text-xs font-semibold text-slate-700">Total {p.total}/100{p.safetyRule && p.total < 80 ? ` ${tr("pri.forced")}` : ""}</p>
          {!OPEN_ENDED(t.status) && <p data-testid={`priority-days-${t.id}`} className="text-xs text-slate-500">Open for {days} {days === 1 ? "day" : "days"} (for information only, no points)</p>}
        </div>
      )}
    </div>
  );
}
