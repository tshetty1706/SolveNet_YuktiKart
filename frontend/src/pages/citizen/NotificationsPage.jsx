import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bell } from "lucide-react";
import { api } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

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
      {items === null && <div data-testid="notifications-loading" className="mt-4 space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-20 w-full rounded-2xl" />)}</div>}
      {items?.length === 0 && <div data-testid="notifications-empty" className="mt-4 flex flex-col items-center gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center"><Bell className="h-7 w-7 text-slate-400" /><p className="font-semibold text-slate-800">No notifications yet</p><p className="text-sm text-slate-600">Updates about your reports will appear here.</p></div>}
      <ul className="mt-4 space-y-3">
        {items?.map((n) => (
          <li key={n.id} data-testid={`notification-${n.kind}`} className={`rounded-2xl border bg-white p-4 shadow-sm ${n.readAt ? "border-[#E2E8F0]" : "border-blue-300"}`}>
            <p className="flex items-center gap-2 text-xs font-semibold capitalize text-slate-500">
              <Bell className="h-3.5 w-3.5" /> {n.kind.replace(/_/g, " ")} · {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
            </p>
            <p className="mt-1 text-slate-900" data-testid="notification-text">{n.payload?.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
