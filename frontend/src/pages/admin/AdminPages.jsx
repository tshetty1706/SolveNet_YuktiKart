import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { api, mediaSrc } from "@/lib/api";
import AdminMap from "@/components/maps/AdminMap";
import { AiWhy, MockAiBadge, PriorityBadge, StatusChip } from "@/components/common/Badges";
import { PhotoPlaceholder } from "@/components/common/Placeholders";
import { formatDistanceToNow } from "date-fns";
import { CATEGORY_LABELS, PRIORITY, TAB_DEFS, inTab } from "@/lib/civic";
import { TicketActions } from "@/components/admin/TicketActions";

const useTickets = (version) => {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/tickets").then((r) => setData(r.data)).catch(() => setData({ items: [] }));
  }, [version]);
  return data;
};

export function AdminTabPage() {
  const { tab } = useParams();
  const { version } = useOutletContext();
  const [bump, setBump] = useState(0);
  const data = useTickets(`${version}-${bump}`);
  const def = TAB_DEFS.find((t) => t.key === tab) || TAB_DEFS[0];
  const count = data ? data.items.filter((t) => inTab(def, t)).length : null;
  return (
    <div>
      <div className="mb-4 flex items-baseline gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{def.label}</h1>
        <span data-testid={`admin-tab-count-${def.key}`} className="rounded-full bg-[#0D2C54] px-3 py-0.5 font-mono text-sm font-bold text-white">
          {count ?? "…"}
        </span>
      </div>
      <p className="mb-4 text-slate-600">{def.blurb}</p>
      <ul className="space-y-3" data-testid={`admin-tab-list-${def.key}`}>
        {(data?.items || []).filter((t) => inTab(def, t)).map((t) => (
          <li key={t.id} data-testid={`ticket-card-${t.id}`} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            {t.mediaUrl ? <img src={mediaSrc(t.mediaUrl)} alt="" data-testid={`ticket-thumb-${t.id}`} className="h-24 w-24 shrink-0 rounded-lg object-cover" />
              : <PhotoPlaceholder label={t.photoLabel || "Placeholder"} className="h-24 w-24 shrink-0 !p-1 text-[9px]" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-slate-900">{t.id}</span>
                <PriorityBadge level={t.priority.level} total={t.priority.total} />
                <StatusChip status={t.status} />
                <span data-testid={`ticket-report-count-${t.id}`} className="rounded-full bg-blue-100 px-2 py-0.5 font-mono text-xs font-bold text-blue-900">
                  {t.reportCount} {t.reportCount === 1 ? "report" : "reports"}
                </span>
                {t.possibleDuplicateOf && (
                  <span data-testid={`ticket-possible-dup-${t.id}`} className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-xs font-bold text-amber-900">
                    Possible duplicate of {t.possibleDuplicateOf}
                  </span>
                )}
              </div>
              <p className="mt-1 font-semibold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]} · <span className="font-normal text-slate-600">{t.placeName}</span></p>
              <p className="text-xs text-slate-500">{t.department} · {formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}</p>
              {t.evidenceFlags?.length > 0 && (
                <p data-testid={`ticket-flags-${t.id}`} className="mt-1 flex flex-wrap gap-1">
                  {t.evidenceFlags.map((f) => <span key={f} className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900">{f}</span>)}
                </p>
              )}
              <div className="mt-2"><AiWhy text={t.aiWhy} mock={t.mock} /></div>
              <div data-testid={`ticket-duplicate-${t.id}`} className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-800">
                <span className="font-mono font-semibold uppercase text-slate-500">Duplicate check: </span>{t.duplicateReason}
                {t.reports.length > 1 && (
                  <ul className="mt-1 list-disc pl-4 text-slate-700" data-testid={`ticket-child-reports-${t.id}`}>
                    {t.reports.map((r) => <li key={r.reportId}><span className="font-mono">{r.reportId}</span>{r.duplicateReason ? ` – ${r.duplicateReason}` : " – first report"}</li>)}
                  </ul>
                )}
              </div>
              <div data-testid={`ticket-fusion-${t.id}`} className="mt-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-800">
                <span className="font-mono font-semibold uppercase text-slate-500">Category check{t.fusionConsistency ? ` · ${t.fusionConsistency}` : ""}: </span>{t.fusionReason}
              </div>
              <div data-testid={`ticket-evidence-${t.id}`} className="mt-1 text-xs text-slate-600">
                <span className="font-mono font-semibold uppercase text-slate-500">Evidence {t.evidenceStatus}: </span>{t.evidenceReason || "—"}
                {t.captureSource ? ` · captured via ${t.captureSource}` : ""}
              </div>
              <TicketActions ticket={t} candidates={data.items.filter((c) => c.id !== t.id && !c.status.startsWith("VERIFIED") && c.status !== "CLOSED_INVALID")} onChanged={() => setBump((b) => b + 1)} />
            </div>
          </li>
        ))}
        {data && !data.items.some((t) => inTab(def, t)) && <li data-testid="admin-tab-empty" className="rounded-lg bg-white p-4 text-slate-600">Nothing here right now.</li>}
      </ul>
      <p className="mt-4 text-xs text-slate-500">Read-only list. Admin actions (confirm, reject, assign, transfer) arrive in a later phase.</p>
    </div>
  );
}

export function AdminMapPage() {
  const { version } = useOutletContext();
  const data = useTickets(version);
  const items = data?.items || [];
  const counts = items.reduce((a, t) => ({ ...a, [t.priority.level]: (a[t.priority.level] || 0) + 1 }), {});
  return (
    <div data-testid="admin-map-page">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Ticket map</h1>
        <span data-testid="map-ticket-count" className="rounded-full bg-[#0D2C54] px-3 py-0.5 font-mono text-sm font-bold text-white">
          {data ? `${items.length} tickets` : "loading…"}
        </span>
        {items.some((t) => t.mock) && <MockAiBadge />}
        {items.some((t) => t.mock) && <span className="text-sm text-slate-600">Tickets marked MOCK AI use mocked AI output.</span>}
      </div>
      <div className="mb-3 flex flex-wrap gap-2" data-testid="map-legend">
        {Object.entries(PRIORITY).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold">
            <span className="h-3 w-3 rounded-full" style={{ background: v.color }} /> {v.label} ({counts[k] || 0})
          </span>
        ))}
      </div>
      <AdminMap tickets={items} />
    </div>
  );
}
