import { Sparkles } from "lucide-react";
import { PRIORITY, STATUS_LABELS, statusClass } from "@/lib/civic";

export const PriorityBadge = ({ level, total }) => {
  const p = PRIORITY[level] || PRIORITY.P4;
  return (
    <span
      data-testid={`priority-badge-${level}`}
      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs font-bold tracking-wider ${p.cls}`}
    >
      {p.label}
      {total != null && <span className="opacity-70">· {total}/100</span>}
    </span>
  );
};

export const StatusChip = ({ status }) => (
  <span
    data-testid={`status-chip-${status}`}
    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${statusClass(status)}`}
  >
    {STATUS_LABELS[status] || status}
  </span>
);

export const MockAiBadge = () => (
  <span
    data-testid="mock-ai-badge"
    className="inline-flex items-center gap-1.5 rounded border border-violet-400 bg-violet-900 px-2.5 py-0.5 font-mono text-xs font-semibold tracking-wide text-violet-100 shadow-sm"
  >
    <Sparkles className="h-3 w-3" /> MOCK AI
  </span>
);

export const AiWhy = ({ text, mock = true }) => (
  <div data-testid="ai-why" className="border-l-4 border-violet-600 bg-violet-50 p-3 text-xs leading-relaxed text-slate-800">
    <div className="mb-1 flex items-center gap-2">
      {mock && <MockAiBadge />}
      <span className="font-mono uppercase tracking-wider text-slate-500">{mock ? "Why" : "AI · Why"}</span>
    </div>
    {text}
  </div>
);
