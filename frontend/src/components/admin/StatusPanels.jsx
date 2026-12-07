import { format } from "date-fns";
import { mediaSrc } from "@/lib/api";
import { AdminActions, CLOSURE_ACTIONS, DEMO_ACTIONS, ESCALATED_ACTIONS, REVIEW_ACTIONS } from "@/components/admin/AdminActions";
import { MockAiBadge } from "@/components/common/Badges";
import { PhotoPlaceholder } from "@/components/common/Placeholders";

export function ReviewPanel({ t, onChanged }) {
  const vs = t.voteSummary || {};
  const photo = t.reports?.[0]?.photoUrl || t.mediaUrl;
  const responding = (vs.confirms || 0) + (vs.fakes || 0);
  return (
    <div data-testid={`review-panel-${t.id}`} className="border-t border-rose-200 bg-rose-50/60 p-3">
      <p className="text-sm font-bold text-rose-900">Flagged by neighbour votes</p>
      <div className="mt-2 flex gap-3">
        {photo ? <img src={mediaSrc(photo)} alt="Original report" data-testid={`review-photo-${t.id}`} className="h-28 w-28 shrink-0 rounded-xl object-cover" />
          : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-28 w-28 shrink-0 !p-1 text-[9px]" />}
        <div className="min-w-0 flex-1 space-y-1 text-xs text-slate-800">
          <p data-testid={`review-votes-${t.id}`} className="text-sm font-semibold text-slate-900">
            {vs.confirms || 0} confirm · {vs.fakes || 0} not present · {vs.cannotVerify || 0} cannot verify
          </p>
          <p>{responding ? `${Math.round(((vs.fakes || 0) / responding) * 100)}% of responding neighbours said not present` : "No responding votes"}</p>
          <p data-testid={`review-facts-${t.id}`}>
            Priority {t.priority.level} {t.priority.total ?? "–"}/100 · AI severity {t.priority.S ?? "–"}/40
            {t.nearestPoi ? ` · ${t.nearestPoi.distanceM} m from ${t.nearestPoi.name} (${t.nearestPoi.type})` : " · no school, hospital, station or market within 100 m"}
          </p>
          <p data-testid={`review-gps-${t.id}`} className="font-mono text-slate-600">GPS {t.lat.toFixed(5)}, {t.lng.toFixed(5)}</p>
        </div>
      </div>
      <AdminActions ticket={t} onChanged={onChanged} only={REVIEW_ACTIONS} />
    </div>
  );
}

const Shot = ({ url, label, title, testid }) => (
  <figure className="min-w-0 flex-1">
    {url ? <img src={mediaSrc(url)} alt={title} data-testid={testid} className="aspect-[4/3] w-full rounded-xl object-cover" />
      : <PhotoPlaceholder label={label || "No photo"} className="aspect-[4/3] w-full !p-1 text-[9px]" />}
    <figcaption className="mt-1 text-xs font-semibold text-slate-700">{title}</figcaption>
  </figure>
);

export function ClosurePanel({ t, onChanged }) {
  const c = t.closure;
  const ac = c.autoCheck || {};
  const before = t.reports?.[0]?.photoUrl || t.mediaUrl;
  return (
    <div data-testid={`closure-panel-${t.id}`} className="border-t border-purple-200 bg-purple-50/60 p-3">
      <p className="text-sm font-bold text-purple-900">Closure waiting for approval</p>
      <div className="mt-2 flex gap-2">
        <Shot url={before} label={t.photoLabel} title="Original report" testid={`closure-before-${t.id}`} />
        <Shot url={c.photoUrl} label={c.photoLabel} title="Closure photo" testid={`closure-after-${t.id}`} />
      </div>
      <div className="mt-2 space-y-1 text-xs text-slate-800">
        <p data-testid={`closure-gps-${t.id}`} className="font-mono">Issue {t.lat.toFixed(5)}, {t.lng.toFixed(5)} · Closure {c.lat?.toFixed(5)}, {c.lng?.toFixed(5)}</p>
        <p data-testid={`closure-distance-${t.id}`}>Closure taken {c.distanceM} m from the issue pin{c.accuracyM != null ? ` · GPS accuracy about ${Math.round(c.accuracyM)} m` : ""}{c.locationSource === "simulated" ? " · simulated (demo)" : ""}</p>
        <p data-testid={`closure-autocheck-${t.id}`}><span className={`mr-1 rounded-full px-2 py-0.5 font-bold ${ac.result === "PASS" ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"}`}>Auto-check {ac.result}</span>{ac.mock && <MockAiBadge />} {ac.reason}</p>
        <p data-testid={`closure-notes-${t.id}`}>Worker notes: {c.notes || "none"}</p>
      </div>
      <AdminActions ticket={t} onChanged={onChanged} only={CLOSURE_ACTIONS} />
    </div>
  );
}

const votesLine = (v = {}) => `${v.fixed || 0} fixed · ${v.notFixed || 0} not fixed · ${v.cannotVerify || 0} cannot verify`;

export function VerifyPanel({ t, onChanged }) {
  const end = t.verifyWindow?.end;
  return (
    <div data-testid={`verify-panel-${t.id}`} className="border-t border-purple-200 bg-purple-50/60 p-3">
      <p className="text-sm font-bold text-purple-900">Community verification in progress</p>
      <p data-testid={`verify-votes-${t.id}`} className="mt-1 text-sm font-semibold text-slate-900">Answers so far: {votesLine(t.closureVotes)}</p>
      <p data-testid={`verify-window-${t.id}`} className="text-xs text-slate-700">{end ? `Window ${new Date(end) > new Date() ? "closes" : "closed"} ${format(new Date(end), "d MMM yyyy, h:mm a")}` : "Window not set"}</p>
      <AdminActions ticket={t} onChanged={onChanged} only={DEMO_ACTIONS} />
    </div>
  );
}

export function EscalatedPanel({ t, onChanged }) {
  const d = t.finalDecision;
  const before = t.reports?.[0]?.photoUrl || t.mediaUrl;
  const votes = d ? { fixed: d.fixed, notFixed: d.notFixed, cannotVerify: d.cannotVerify } : t.closureVotes;
  return (
    <div data-testid={`escalated-panel-${t.id}`} className="border-t border-rose-200 bg-rose-50/60 p-3">
      <p className="text-sm font-bold text-rose-900">Needs an admin decision</p>
      {t.closure && (
        <div className="mt-2 flex gap-2">
          <Shot url={before} label={t.photoLabel} title="Original report" testid={`escalated-before-${t.id}`} />
          <Shot url={t.closure.photoUrl} label={t.closure.photoLabel} title="Closure photo" testid={`escalated-after-${t.id}`} />
        </div>
      )}
      <p data-testid={`escalated-reason-${t.id}`} className="mt-2 text-sm text-slate-900">{d?.reason || t.closure?.finalReason || "No decision reason was stored."}</p>
      <p data-testid={`escalated-votes-${t.id}`} className="text-xs text-slate-700">
        Reporter: {d ? (d.reporterVote ? d.reporterVote.replace("_", " ") : "no response") : "–"} · Neighbours: {votesLine(votes)}
      </p>
      <AdminActions ticket={t} onChanged={onChanged} only={ESCALATED_ACTIONS} />
    </div>
  );
}

