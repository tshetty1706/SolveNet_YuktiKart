import { Sparkles } from "lucide-react";
import { FRIENDLY_STATUS, PRIORITY, STATUS_LABELS, statusClass } from "@/lib/civic";
import { safetyReasonKey } from "@/lib/priorityText";
import { useT } from "@/lib/i18n";

export const PriorityBadge = ({ level, total, priority }) => {
  const { t } = useT();
  const p = PRIORITY[level] || PRIORITY.P4;
  const reasonKey = safetyReasonKey(priority);
  return (
    <span
      data-testid={`priority-badge-${level}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${p.cls}`}
    >
      {reasonKey ? `${t("pri.critical")}: ${t(reasonKey)}` : p.label}
      {!reasonKey && total != null && <span>{`${total}/100`}</span>}
    </span>
  );
};

export const StatusChip = ({ status, friendly = false }) => (
  <span
    data-testid={`status-chip-${status}`}
    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${statusClass(status)}`}
  >
    {(friendly ? FRIENDLY_STATUS[status] : null) || STATUS_LABELS[status] || status}
  </span>
);

export const MockAiBadge = () => (
  <span
    data-testid="mock-ai-badge"
    className="inline-flex items-center gap-1.5 rounded-full border border-violet-400 bg-violet-900 px-2.5 py-0.5 text-xs font-semibold text-violet-100"
  >
    <Sparkles className="h-3 w-3" /> MOCK AI
  </span>
);

export const SeededBadge = () => (
  <span data-testid="seeded-demo-badge" className="inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
    Seeded demo values
  </span>
);

export const AiWhy = ({ text, mock = false, seeded = false, big = false }) => (
  <div data-testid="ai-why" className={`rounded-xl border border-blue-100 bg-blue-50/60 p-3 leading-relaxed text-slate-800 ${big ? "text-base" : "text-xs"}`}>
    <div className="mb-1 flex flex-wrap items-center gap-2">
      {mock && <MockAiBadge />}
      {seeded && <SeededBadge />}
      <span className="font-semibold text-slate-600">Why</span>
    </div>
    {text}
  </div>
);
