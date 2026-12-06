import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight, ClipboardList, MapPin, Navigation } from "lucide-react";
import { api, mediaSrc } from "@/lib/api";
import { useGps } from "@/lib/useGps";
import { distanceM, fmtDistance } from "@/lib/geo";
import { CATEGORY_LABELS } from "@/lib/civic";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { PriorityBadge, StatusChip } from "@/components/common/Badges";
import { PhotoPlaceholder } from "@/components/common/Placeholders";

export const navigateUrl = (t) => `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}&travelmode=driving`;

export function requiredAction(t) {
  if (t.status === "PENDING_CLOSURE_APPROVAL") return { text: "Closure sent. Waiting for admin approval.", tone: "wait" };
  if (t.status === "REJECTED") return { text: "HIGH PRIORITY: the community said this is not fixed. Go back, finish the repair and upload a new closure photo.", tone: "bad" };
  const last = t.lastClosureCheck;
  if (last?.result === "REJECTED") return { text: `${last.reason} Fix it and upload a new closure photo.`, tone: "bad" };
  if (last?.result === "FAIL") return { text: `Last closure did not pass: ${last.reason}`, tone: "bad" };
  return { text: "Fix the issue, then upload a closure photo at the site.", tone: "todo" };
}

const TONE = { wait: "bg-purple-50 text-purple-900", bad: "bg-rose-50 text-rose-900", todo: "bg-blue-50 text-blue-900" };

function TaskCard({ t, here }) {
  const p1 = t.priority.level === "P1";
  const act = requiredAction(t);
  const dist = here ? distanceM(here, t) : null;
  return (
    <article data-testid={`worker-task-${t.id}`} className={`${cardCls} overflow-hidden ${p1 ? "!border-2 !border-red-600" : ""}`}>
      {p1 && <p data-testid={`worker-task-critical-${t.id}`} className="flex items-center gap-1.5 bg-red-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white"><AlertTriangle className="h-3.5 w-3.5" /> Critical, do first</p>}
      <Link to={`/worker/task/${t.id}`} data-testid={`worker-task-open-${t.id}`} className="flex gap-3 p-4 hover:bg-slate-50">
        {t.mediaUrl ? <img src={mediaSrc(t.mediaUrl)} alt="Original report" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
          : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-20 w-20 shrink-0 !p-1 text-[9px]" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold text-slate-900">{t.id}</span>
            <PriorityBadge level={t.priority.level} total={t.priority.total} forced={t.priority.safetyForced} />
          </div>
          <p className="mt-0.5 font-semibold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]}</p>
          <p className="truncate text-sm text-slate-600">{t.placeName}</p>
          <p data-testid={`worker-task-distance-${t.id}`} className="flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5" /> {dist != null ? `${fmtDistance(dist)} from you` : "Distance unknown (turn on location)"}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 self-center text-slate-400" />
      </Link>
      <div className="space-y-2 px-4 pb-4">
        <div className="flex items-center gap-2"><StatusChip status={t.status} /></div>
        <p data-testid={`worker-task-action-${t.id}`} className={`rounded-xl p-3 text-sm font-medium ${TONE[act.tone]}`}>{act.text}</p>
        <a href={navigateUrl(t)} target="_blank" rel="noopener noreferrer" data-testid={`worker-navigate-${t.id}`}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1D4ED8] font-semibold text-[#1D4ED8] hover:bg-blue-50">
          <Navigation className="h-4 w-4" /> Navigate
        </a>
      </div>
    </article>
  );
}

export default function WorkerTasks() {
  const [tasks, setTasks] = useState(null);
  const gps = useGps(true, 0);
  const here = gps.status === "ok" ? { lat: gps.lat, lng: gps.lng } : null;
  useEffect(() => {
    api.get("/worker/tasks").then((r) => setTasks(r.data.items)).catch(() => setTasks([]));
  }, []);
  return (
    <div className="space-y-4" data-testid="worker-tasks-page">
      <h1 className="text-2xl font-extrabold text-slate-900">Assigned tasks</h1>
      {tasks === null && <div data-testid="worker-loading" className="space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-48 w-full rounded-2xl" />)}</div>}
      {tasks?.length === 0 && (
        <div data-testid="worker-no-tasks" className={`${cardCls} flex flex-col items-center gap-1 p-8 text-center`}>
          <ClipboardList className="h-7 w-7 text-slate-400" /><p className="font-semibold text-slate-800">No tasks assigned right now</p>
          <p className="text-sm text-slate-600">New assignments will show up here.</p>
        </div>
      )}
      {tasks?.map((t) => <TaskCard key={t.id} t={t} here={here} />)}
    </div>
  );
}
