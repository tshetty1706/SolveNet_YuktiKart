import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ImageOff, Navigation } from "lucide-react";
import { api, errMsg, mediaSrc } from "@/lib/api";
import { CATEGORY_LABELS } from "@/lib/civic";
import { useT } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { PriorityBadge, StatusChip } from "@/components/common/Badges";
import { MiniMap } from "@/components/report/LocationCheckCard";
import { ClosureForm } from "@/components/worker/ClosureForm";
import { navigateUrl, requiredAction } from "@/pages/worker/WorkerTasks";

function Photos({ t }) {
  const photos = (t.reports || []).filter((r) => r.photoUrl || r.photoLabel);
  if (!photos.length) photos.push({ reportId: t.id, photoUrl: t.mediaUrl, photoLabel: t.photoLabel });
  return (
    <div data-testid="worker-detail-photos" className="flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none]">
      {photos.map((p) => (
        <div key={p.reportId} className="aspect-[4/3] w-full shrink-0 snap-center overflow-hidden rounded-2xl bg-slate-100">
          {p.photoUrl ? <img src={mediaSrc(p.photoUrl)} alt={`Original photo ${p.reportId}`} className="h-full w-full object-cover" />
            : <div className="grid h-full place-items-center text-sm text-slate-500"><ImageOff className="h-6 w-6" />{p.photoLabel}</div>}
        </div>
      ))}
    </div>
  );
}

export default function WorkerTaskDetail() {
  const { id } = useParams();
  const { t: tr } = useT();
  const [st, setSt] = useState({ loading: true });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    api.get(`/worker/tasks/${id}`).then((r) => setSt({ t: r.data })).catch((e) => setSt({ error: errMsg(e, "We could not load this task.") }));
  }, [id, nonce]);
  const t = st.t;
  return (
    <div data-testid="worker-task-detail" className="space-y-4">
      <Link to="/worker" data-testid="worker-back" className="inline-flex h-12 items-center gap-1.5 text-sm font-semibold text-[#07833F]"><ArrowLeft className="h-4 w-4" /> {tr("wk.back")}</Link>
      {st.loading && <Skeleton className="h-72 w-full rounded-2xl" />}
      {st.error && <p data-testid="worker-detail-error" className="rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-900">{st.error}</p>}
      {t && (
        <>
          {requiredAction(t).tone === "bad" && (
            <p data-testid="worker-sent-back" className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-900">{tr("wk.sentBack", { reason: requiredAction(t).text })}</p>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{t.id}</h1>
              <PriorityBadge level={t.priority.level} total={t.priority.total} priority={t.priority} />
            </div>
            <p className="font-semibold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]} · <span className="font-normal text-slate-600">{t.placeName}</span></p>
            <div className="mt-2"><StatusChip status={t.status} /></div>
          </div>
          <Photos t={t} />
          <p className="text-sm text-slate-700">{t.text || "No description from the reporter."}</p>
          <div className={`${cardCls} p-3`}>
            <MiniMap lat={t.lat} lng={t.lng} accuracy={0} />
            <a href={navigateUrl(t)} target="_blank" rel="noopener noreferrer" data-testid="worker-detail-navigate"
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#07833F] font-bold text-white hover:bg-[#066932]">
              <Navigation className="h-4 w-4" /> {tr("wk.navigate")}
            </a>
          </div>
          {requiredAction(t).tone !== "bad" && <p data-testid="worker-detail-action" className="rounded-xl bg-[#E7F7EA] p-3 text-sm font-medium text-[#066932]">{requiredAction(t).text}</p>}
          {t.status === "IN_PROGRESS" || t.status === "REJECTED" ? (
            <section className={`${cardCls} p-4`} data-testid="worker-closure-section">
              <h2 className="mb-3 text-lg font-bold text-[#0F172A]">{tr("wk.closeTitle")}</h2>
              <ClosureForm ticket={t} onDone={() => setNonce((n) => n + 1)} />
            </section>
          ) : t.closure && (
            <section className={`${cardCls} p-4`} data-testid="worker-closure-sent">
              <h2 className="text-lg font-bold text-[#0F172A]">{tr("wk.closureSent")}</h2>
              {t.closure.photoUrl && <img src={mediaSrc(t.closure.photoUrl)} alt="Closure" className="mt-2 aspect-[4/3] w-full rounded-xl object-cover" />}
              <p className="mt-2 text-sm text-slate-700">{t.closure.autoCheck?.reason}</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
