import { format, formatDistanceToNow } from "date-fns";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { mediaSrc } from "@/lib/api";
import { CATEGORY_LABELS, SOURCE_NAMES, flagText } from "@/lib/civic";
import { plain } from "@/lib/plainText";
import { MockAiBadge, PriorityBadge, StatusChip } from "@/components/common/Badges";
import { MiniMap } from "@/components/report/LocationCheckCard";
import { AdminActions } from "@/components/admin/AdminActions";
import { PriorityBreakdown } from "@/components/tickets/PriorityBreakdown";
import { CopyId, Gallery, History, Timeline } from "@/components/tickets/ticketParts";

const MAIN_ACTIONS = ["confirm", "reject", "assign", "reassign", "closure-approve", "closure-reject", "accept-closure", "reopen", "review-dismiss", "review-close-invalid"];

const Title = ({ children }) => <h3 className="mb-2 text-sm font-bold text-slate-700">{children}</h3>;

function Fold({ id, title, children }) {
  return (
    <details data-testid={id} className="group mt-3 rounded-2xl border border-[#E2E8F0] bg-white">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold text-[#1D4ED8] [&::-webkit-details-marker]:hidden">
        {title} <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 px-4 pb-4 text-sm text-slate-800">{children}</div>
    </details>
  );
}

function Shot({ url, label, title, testid }) {
  return (
    <figure className="min-w-0 flex-1">
      {url ? <img src={mediaSrc(url)} alt={title} data-testid={testid} className="aspect-[4/3] w-full rounded-xl object-cover" />
        : <div className="grid aspect-[4/3] w-full place-items-center rounded-xl bg-slate-100 p-2 text-center text-xs text-slate-500">{label || "Photo not available"}</div>}
      <figcaption className="mt-1 text-xs font-semibold text-slate-700">{title}</figcaption>
    </figure>
  );
}

const uniq = (list) => {
  const out = [];
  list.filter(Boolean).forEach((s) => { if (!out.some((o) => o.includes(s) || s.includes(o))) out.push(s); });
  return out;
};

export function AdminBody({ st, onChanged }) {
  const { ticket: t, report: r, history = [], closure } = st;
  const flags = [...new Set([...(t.evidenceFlags || []), ...(t.evidenceStatus === "REVIEW_REQUIRED" ? ["REVIEW_REQUIRED"] : [])])];
  const vs = t.voteSummary || {};
  const before = t.reports?.[0]?.photoUrl || t.mediaUrl;
  const acc = r?.locationAccuracyM;
  const source = r?.locationSource;
  const place = r?.placeName || t.placeName;
  const poi = t.nearestPoi ? `${t.nearestPoi.name} (${t.nearestPoi.type}), about ${t.nearestPoi.distanceM} m away` : "No school, hospital, station or market within 100 m";
  const clean = { ...t, priority: { ...t.priority, breakdown: (t.priority.breakdown || []).map((b) => ({ ...b, reason: plain(b.reason) })) } };
  const reasons = uniq([plain(t.fusionReason), plain(t.aiWhy), plain(t.duplicateReason)]);
  const routing = uniq([plain(t.routingReason), plain(t.wardReason)]);

  return (
    <div className="px-5 pb-8 pt-3" data-testid="ticket-detail-body">
      <div className="flex flex-wrap items-center gap-3">
        <span data-testid="detail-tracking-id" className="text-2xl font-extrabold text-slate-900">{t.id}</span>
        <CopyId value={t.id} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <StatusChip status={t.status} friendly />
        <PriorityBadge level={t.priority.level} total={t.priority.total} priority={t.priority} />
        {t.mock && <MockAiBadge />}
        {t.seeded && <span data-testid="sample-data-tag" className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Sample data</span>}
      </div>

      <div className="mt-4" data-testid="detail-photos">
        {closure?.photoUrl && (
          <div className="flex gap-2">
            <Shot url={before} label={t.photoLabel} title="Before" testid={`detail-before-${t.id}`} />
            <Shot url={closure.photoUrl} label={closure.photoLabel} title="After" testid={`detail-after-${t.id}`} />
          </div>
        )}
        {(!closure?.photoUrl || (t.reports || []).filter((x) => x.photoUrl).length > 1) && <Gallery ticket={t} />}
      </div>

      <section data-testid="detail-what" className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-sm text-slate-800">
        <p data-testid="detail-category" className="text-base font-bold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]}</p>
        <p data-testid="detail-description" className="mt-0.5">{t.text || "No description was added."}</p>
        <p data-testid="detail-others" className="mt-2 font-semibold">{t.reportCount} {t.reportCount === 1 ? "report" : "reports"} · {vs.confirms || 0} {(vs.confirms || 0) === 1 ? "confirm" : "confirms"} · {vs.fakes || 0} not present</p>
        <p data-testid="detail-nearest-place" className="mt-1"><span className="font-semibold">Nearest place:</span> {poi}</p>
        <p data-testid="detail-department" className="mt-1"><span className="font-semibold">Department:</span> {t.department} · <span data-testid="detail-ward" className="inline"><span className="font-semibold">Ward:</span> {t.ward || "Outside our wards"}</span></p>
        <p data-testid="detail-time" className="mt-1 text-slate-600">Reported {format(new Date(t.createdAt), "d MMM yyyy, h:mm a")} ({formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })})</p>
        {flags.length > 0 && (
          <div data-testid="detail-flags" className="mt-3 space-y-1.5">
            {flags.map((f) => (
              <p key={f} className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0" /> {flagText(f)}</p>
            ))}
          </div>
        )}
      </section>

      <section data-testid="detail-actions" className="mt-4">
        <Title>Actions</Title>
        <AdminActions ticket={t} onChanged={onChanged} main={MAIN_ACTIONS} />
      </section>

      <section data-testid="detail-progress" className="mt-5">
        <Title>Progress</Title>
        <Timeline status={t.status} createdAt={t.createdAt} />
      </section>

      <div className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white px-4" data-testid="detail-priority">
        <PriorityBreakdown ticket={clean} title="Why this priority?" />
      </div>

      <Fold id="detail-location" title="Location and map">
        <p data-testid="detail-location-line">
          Reported at {place}{acc != null ? ` · GPS accuracy about ${Math.round(acc)} m` : ""}{source ? ` · location from ${SOURCE_NAMES[source] || source}` : ""}
        </p>
        <MiniMap lat={t.lat} lng={t.lng} accuracy={source === "pin" ? 0 : acc} />
      </Fold>

      <Fold id="detail-routing" title="How it was classified and routed">
        {routing.map((x) => <p key={x} data-testid="detail-routing-reason">{x}</p>)}
        {reasons.map((x) => <p key={x} data-testid="detail-fusion-reason" className="text-slate-700">{x}</p>)}
      </Fold>

      {history.length > 0 && (
        <section data-testid="detail-history" className="mt-5">
          <Title>History</Title>
          <History items={history} />
        </section>
      )}
    </div>
  );
}
