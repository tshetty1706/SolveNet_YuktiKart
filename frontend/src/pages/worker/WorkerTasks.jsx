import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronDown, ChevronRight, ClipboardList, Clock3, FileText, Flag, HardHat, MapPin, Navigation, Wrench } from "lucide-react";
import { api, mediaSrc } from "@/lib/api";
import { useGps } from "@/lib/useGps";
import { distanceM, fmtDistance } from "@/lib/geo";
import { CATEGORY_LABELS } from "@/lib/civic";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { PriorityBadge } from "@/components/common/Badges";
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
const LOOK = {
  P1: { card: "border-red-300 bg-red-50/40", tag: "bg-red-100 text-red-800", icon: AlertTriangle, key: "wk.tagP1" },
  P2: { card: "border-amber-300 bg-amber-50/40", tag: "bg-amber-100 text-amber-900", icon: Clock3, key: "wk.tagP2" },
  P3: { card: "border-emerald-300 bg-white", tag: "bg-emerald-100 text-emerald-900", icon: Flag, key: "wk.tagP3" },
  P4: { card: "border-slate-200 bg-white", tag: "bg-slate-100 text-slate-700", icon: Flag, key: "wk.tagP4" },
};

function TaskCard({ t, here }) {
  const { t: tr } = useT();
  const look = LOOK[t.priority.level] || LOOK.P4;
  const Icon = look.icon;
  const act = requiredAction(t);
  const dist = here ? distanceM(here, t) : null;
  return (
    <article data-testid={`worker-task-${t.id}`} className={`overflow-hidden rounded-2xl border-2 p-3 shadow-sm ${look.card}`}>
      <p data-testid={`worker-task-critical-${t.id}`} className={`mb-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${look.tag}`}><Icon className="h-3.5 w-3.5" /> {tr(look.key)}</p>
      <Link to={`/worker/task/${t.id}`} data-testid={`worker-task-open-${t.id}`} className="flex gap-3">
        {t.mediaUrl ? <img src={mediaSrc(t.mediaUrl)} alt="Original report" className="h-[88px] w-[88px] shrink-0 rounded-xl object-cover" />
          : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-[88px] w-[88px] shrink-0 !p-1 text-[9px]" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold text-[#0F172A]">{t.id}</span>
            <PriorityBadge level={t.priority.level} total={t.priority.total} priority={t.priority} />
          </div>
          <p className="mt-0.5 text-lg font-bold leading-tight text-[#0F172A]">{CATEGORY_LABELS[t.primaryCategory]}</p>
          <p className="flex items-start gap-1 text-sm text-[#475569]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#07833F]" /> <span className="min-w-0 break-words">{t.placeName}</span></p>
          {dist != null && <p data-testid={`worker-task-distance-${t.id}`} className="text-xs text-[#475569]">{tr("wk.away", { d: fmtDistance(dist) })}</p>}
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 self-center text-slate-500" />
      </Link>
      <p data-testid={`worker-task-action-${t.id}`} className={`mt-3 rounded-xl p-3 text-sm font-medium ${TONE[act.tone]}`}>{act.text}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to={`/worker/task/${t.id}`} data-testid={`worker-view-${t.id}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#07833F] bg-white text-sm font-bold text-[#07833F] hover:bg-[#E7F7EA]"><FileText className="h-4 w-4" /> {tr("wk.view")}</Link>
        <a href={navigateUrl(t)} target="_blank" rel="noopener noreferrer" data-testid={`worker-navigate-${t.id}`}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#07833F] text-sm font-bold text-white hover:bg-[#066932]"><Navigation className="h-4 w-4" /> {tr("wk.navigate")}</a>
      </div>
    </article>
  );
}

const Tile = ({ icon: Icon, n, label, cls, testid }) => (
  <div data-testid={testid} className="flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${cls}`}><Icon className="h-5 w-5" /></span>
    <span className="min-w-0"><span className="block text-2xl font-extrabold leading-none text-[#0F172A]">{n}</span><span className="mt-0.5 block text-xs font-medium leading-tight text-[#475569]">{label}</span></span>
  </div>
);

const CITY = (
  <svg aria-hidden="true" viewBox="0 0 160 60" className="h-14 w-auto shrink-0">
    <path d="M0 56 Q80 46 160 56 V60 H0Z" fill="#BFE6CD" />
    <rect x="24" y="30" width="14" height="26" fill="#CDEFD9" /><rect x="42" y="18" width="16" height="38" fill="#9ED8B5" /><rect x="62" y="26" width="14" height="30" fill="#CDEFD9" />
    <rect x="80" y="10" width="16" height="46" fill="#07833F" opacity=".85" /><rect x="100" y="24" width="14" height="32" fill="#9ED8B5" />
    <circle cx="136" cy="34" r="12" fill="#5CBF82" /><rect x="135" y="40" width="3" height="16" fill="#8B6B4A" />
  </svg>
);

export default function WorkerTasks() {
  const { user } = useAuth();
  const { t } = useT();
  const [tasks, setTasks] = useState(null);
  const [sort, setSort] = useState("priority");
  const gps = useGps(true, 0);
  const here = gps.status === "ok" ? { lat: gps.lat, lng: gps.lng } : null;
  useEffect(() => {
    api.get("/worker/tasks").then((r) => setTasks(r.data.items)).catch(() => setTasks([]));
  }, []);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "wk.morning" : hour < 17 ? "wk.afternoon" : "wk.evening";
  const list = tasks ? [...tasks] : [];
  if (sort === "newest") list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const working = list.filter((x) => x.status === "IN_PROGRESS" || x.status === "REJECTED").length;
  return (
    <div className="space-y-4" data-testid="worker-tasks-page">
      <section className="flex items-center gap-3 overflow-hidden rounded-2xl bg-white p-3 shadow-sm">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#E7F7EA] text-[#07833F]"><HardHat className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold text-[#0F172A]">{t(greet, { name: user.name })}</h1>
          <p data-testid="worker-name" className="text-sm text-[#475569]">{t("wk.role")}</p>
        </div>
        {CITY}
      </section>
      <div className="grid grid-cols-2 gap-3" data-testid="worker-tiles">
        <Tile testid="worker-tile-assigned" icon={ClipboardList} n={tasks ? list.length : "–"} label={t("wk.tileAssigned")} cls="bg-[#E7F7EA] text-[#07833F]" />
        <Tile testid="worker-tile-progress" icon={Wrench} n={tasks ? working : "–"} label={t("wk.tileProgress")} cls="bg-blue-50 text-blue-700" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 data-testid="worker-list-title" className="text-lg font-extrabold text-[#0F172A]">{t("wk.listTitle", { n: tasks ? list.length : 0 })}</h2>
        <label className="relative inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-sm font-semibold text-[#0F172A]">
          <span className="sr-only">{t("wk.sort")}</span>
          <select data-testid="worker-sort" value={sort} onChange={(e) => setSort(e.target.value)} className="h-full appearance-none bg-transparent pr-2 focus:outline-none">
            <option value="priority">{t("wk.sort")}: {t("wk.sortPriority")}</option>
            <option value="newest">{t("wk.sort")}: {t("wk.sortNewest")}</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 h-4 w-4" />
        </label>
      </div>
      {tasks === null && <div data-testid="worker-loading" className="space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-56 w-full rounded-2xl" />)}</div>}
      {tasks?.length === 0 && (
        <div data-testid="worker-no-tasks" className={`${cardCls} flex flex-col items-center gap-1 p-8 text-center`}>
          <ClipboardList className="h-7 w-7 text-slate-500" /><p className="font-semibold text-slate-800">{t("wk.none")}</p>
          <p className="text-sm text-slate-600">{t("wk.noneHint")}</p>
        </div>
      )}
      {list.map((x) => <TaskCard key={x.id} t={x} here={here} />)}
    </div>
  );
}
