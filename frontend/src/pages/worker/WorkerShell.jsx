import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Navigation } from "lucide-react";
import { api } from "@/lib/api";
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
    <div className="mx-auto min-h-screen max-w-md border-x border-slate-200 bg-[#F4F6F9] shadow-xl" data-testid="worker-shell">
      <header className="flex items-center justify-between bg-[#0D2C54] px-4 py-3 text-white">
        <div>
          <Logo light />
          <p data-testid="worker-name" className="mt-1 text-sm opacity-90">{user.name} · Field worker</p>
        </div>
        <button data-testid="logout-button" onClick={() => { logout(); nav("/"); }} className="inline-flex h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold hover:bg-white/10">
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </header>
      <main className="space-y-4 px-4 py-5">
        <h1 className="text-2xl font-extrabold text-slate-900">Assigned tasks</h1>
        {tasks === null && <p className="text-slate-600">Loading…</p>}
        {tasks && tasks.length === 0 && <p data-testid="worker-no-tasks" className="rounded-lg bg-white p-4 text-slate-600">No tasks assigned right now.</p>}
        {tasks?.map((t) => (
          <article key={t.id} data-testid={`worker-task-${t.id}`} className={`rounded-xl border-2 bg-white p-4 shadow-sm ${t.priority.level === "P1" ? "border-red-500" : "border-slate-200"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold text-slate-700">{t.id}</span>
              <PriorityBadge level={t.priority.level} />
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{CATEGORY_LABELS[t.primaryCategory]}</h2>
            <p className="text-sm text-slate-600">{t.placeName}</p>
            <div className="mt-2"><StatusChip status={t.status} /></div>
            <div className="mt-3"><PhotoPlaceholder label={t.photoLabel} className="h-24" /></div>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`} target="_blank" rel="noopener noreferrer"
              data-testid={`worker-navigate-${t.id}`}
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-[#0D2C54] font-semibold text-[#0D2C54] hover:bg-blue-50">
              <Navigation className="h-4 w-4" /> Navigate
            </a>
          </article>
        ))}
        <ComingSoon testid="placeholder-worker-closure" title="Submit closure photo" phase="a later phase"
          bullets={["Live camera only, must be at the issue site", "Admin approves before the community verifies"]} />
      </main>
    </div>
  );
}
