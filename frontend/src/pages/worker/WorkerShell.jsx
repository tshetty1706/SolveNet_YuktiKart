import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, LogOut, Navigation } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cardCls } from "@/components/common/ui-bits";
import { api, mediaSrc } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/common/ui-bits";
import { PriorityBadge, StatusChip } from "@/components/common/Badges";
import { PhotoPlaceholder, ComingSoon } from "@/components/common/Placeholders";
import { CATEGORY_LABELS } from "@/lib/civic";

export default function WorkerShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [tasks, setTasks] = useState(null);
  useEffect(() => {
    api.get("/worker/tasks").then((r) => setTasks(r.data.items)).catch(() => setTasks([]));
  }, []);

  return (
    <div className="mx-auto min-h-screen max-w-md border-x border-[#E2E8F0] bg-[#F8FAFC] pb-24" data-testid="worker-shell">
      <header className="flex items-center justify-between bg-[#1D4ED8] px-4 py-3 text-white">
        <div>
          <Logo light />
          <p data-testid="worker-name" className="mt-1 text-sm opacity-90">{user.name} · Field worker</p>
        </div>
      </header>
      <main className="space-y-4 px-4 py-5">
        <h1 className="text-2xl font-extrabold text-slate-900">Assigned tasks</h1>
        {tasks === null && <div data-testid="worker-loading" className="space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-48 w-full rounded-2xl" />)}</div>}
        {tasks && tasks.length === 0 && <div data-testid="worker-no-tasks" className={`${cardCls} flex flex-col items-center gap-1 p-8 text-center`}><ClipboardList className="h-7 w-7 text-slate-400" /><p className="font-semibold text-slate-800">No tasks assigned right now</p><p className="text-sm text-slate-600">New assignments will show up here.</p></div>}
        {tasks?.map((t) => (
          <article key={t.id} data-testid={`worker-task-${t.id}`} className={`${cardCls} p-4 ${t.priority.level === "P1" ? "!border-red-500 border-2" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-700">{t.id}</span>
              <PriorityBadge level={t.priority.level} />
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]}</h2>
            <p className="text-sm text-slate-600">{t.placeName}</p>
            <div className="mt-2"><StatusChip status={t.status} /></div>
            <div className="mt-3">{t.mediaUrl ? <img src={mediaSrc(t.mediaUrl)} alt="" className="h-32 w-full rounded-xl object-cover" /> : <PhotoPlaceholder label={t.photoLabel || "No photo"} className="h-24" />}</div>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`} target="_blank" rel="noopener noreferrer"
              data-testid={`worker-navigate-${t.id}`}
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1D4ED8] font-semibold text-[#1D4ED8] hover:bg-blue-50">
              <Navigation className="h-4 w-4" /> Navigate
            </a>
          </article>
        ))}
        <ComingSoon testid="placeholder-worker-closure" title="Submit closure photo" phase="a later phase"
          bullets={["Live camera only, must be at the issue site", "Admin approves before the community verifies"]} />
      </main>
      <nav data-testid="worker-tabbar" className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 border-t border-[#E2E8F0] bg-white">
        <span data-testid="worker-tab-tasks" className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#1D4ED8]"><ClipboardList className="h-5 w-5" /> Tasks</span>
        <button data-testid="logout-button" onClick={() => { logout(); nav("/"); }} className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500"><LogOut className="h-5 w-5" /> Log out</button>
      </nav>
    </div>
  );
}
