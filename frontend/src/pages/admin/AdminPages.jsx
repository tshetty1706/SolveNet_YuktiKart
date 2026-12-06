import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { ComingSoon } from "@/components/common/Placeholders";
import AdminMap from "@/components/maps/AdminMap";
import { MockAiBadge } from "@/components/common/Badges";
import { PRIORITY, TAB_DEFS, inTab } from "@/lib/civic";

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
  const data = useTickets(version);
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
      <ComingSoon testid={`admin-tab-placeholder-${def.key}`} title={`${def.label} queue`} phase="Phase 2"
        bullets={["Ticket cards with priority breakdown", "Confirm, reject, transfer and assign actions", "Every action recorded in an append-only audit log"]} />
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
        <MockAiBadge />
        <span className="text-sm text-slate-600">AI output on this page is mocked.</span>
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
