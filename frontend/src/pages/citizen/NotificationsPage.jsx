import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bell } from "lucide-react";
import { api } from "@/lib/api";

export default function NotificationsPage() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get("/notifications").then(async (r) => {
      if (!alive) return;
      setItems(r.data.items);
      const unread = r.data.items.filter((n) => !n.readAt);
      await Promise.all(unread.map((n) => api.post(`/notifications/${n.id}/read`).catch(() => {})));
    }).catch(() => setItems([]));
    return () => { alive = false; };
  }, []);

  return (
    <div data-testid="notifications-page">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Notifications</h1>
      <p className="mt-1 text-sm text-slate-600">In-app updates only.</p>
      {items === null && <p className="mt-4 text-slate-600">Loading…</p>}
      {items?.length === 0 && <p data-testid="notifications-empty" className="mt-4 rounded-lg bg-white p-4 text-slate-600">No notifications yet.</p>}
      <ul className="mt-4 space-y-3">
        {items?.map((n) => (
          <li key={n.id} data-testid={`notification-${n.kind}`} className={`rounded-xl border-2 bg-white p-4 ${n.readAt ? "border-slate-200" : "border-blue-300"}`}>
            <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-slate-500">
              <Bell className="h-3.5 w-3.5" /> {n.kind.replace(/_/g, " ")} · {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
            </p>
            <p className="mt-1 text-slate-900" data-testid="notification-text">{n.payload?.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
