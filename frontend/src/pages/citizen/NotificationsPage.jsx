import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bell, ImageOff, MapPin } from "lucide-react";
import { api, mediaSrc } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { VoteAnswer, VoteButtons } from "@/components/feed/VoteButtons";

function NearbyIssue({ n, onVoted }) {
  const p = n.payload || {};
  return (
    <div className="mt-2 flex gap-3">
      {p.thumbnail ? <img src={mediaSrc(p.thumbnail)} alt="Reported issue" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
        : <div className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-slate-200 text-slate-500"><ImageOff className="h-5 w-5" /></div>}
      <div className="min-w-0 flex-1">
        <p data-testid="notification-place" className="font-semibold text-slate-900">{p.place}</p>
        <p data-testid="notification-distance" className="flex items-center gap-1 text-sm text-slate-600"><MapPin className="h-3.5 w-3.5" /> about {p.distanceM} m from your home pin</p>
        <div className="mt-2">
          {n.answeredAt ? <VoteAnswer value={n.answer} testid={`notification-answer-${n.id}`} />
            : <VoteButtons ticketId={p.ticketId} channel="notification" testid={`notification-vote-${n.id}`} onVoted={(v) => onVoted(n.id, v)} />}
        </div>
      </div>
    </div>
  );
}

const Thumb = ({ url, label }) => (
  <figure className="min-w-0 flex-1">
    {url ? <img src={mediaSrc(url)} alt={label} className="aspect-[4/3] w-full rounded-xl object-cover" />
      : <div className="grid aspect-[4/3] w-full place-items-center rounded-xl bg-slate-200 text-slate-500"><ImageOff className="h-5 w-5" /></div>}
    <figcaption className="mt-0.5 text-[11px] font-semibold text-slate-600">{label}</figcaption>
  </figure>
);

function ClosureCheck({ n, onVoted }) {
  const p = n.payload || {};
  const reporter = n.kind === "closure_reporter";
  return (
    <div className="mt-2">
      <p className="text-sm text-slate-900" data-testid="notification-text">{p.text}</p>
      <div className="mt-2 flex gap-2" data-testid={`notification-before-after-${n.id}`}>
        <Thumb url={p.beforePhoto} label="Original" /><Thumb url={p.afterPhoto} label="Closure photo" />
      </div>
      <p className="mt-1 flex items-center gap-1 text-xs text-slate-600"><MapPin className="h-3.5 w-3.5" /> {p.place}{p.distanceM != null ? ` · about ${p.distanceM} m from your home pin` : ""}</p>
      <div className="mt-2">
        {n.answeredAt ? <VoteAnswer value={n.answer} testid={`notification-answer-${n.id}`} />
          : <VoteButtons ticketId={p.ticketId} channel="notification" phase="closure" reporter={reporter} testid={`notification-vote-${n.id}`} onVoted={(v) => onVoted(n.id, v)} />}
      </div>
    </div>
  );
}

const KIND_TITLES = { nearby_issue: "Issue near your home", closure_reporter: "Your issue was marked resolved", closure_neighbour: "Community verification", final_status: "Final status of your issue", task_retasked: "High-priority task alert", task_reopened: "High-priority task alert" };

export default function NotificationsPage() {
  const [items, setItems] = useState(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let alive = true;
    api.get("/notifications").then(async (r) => {
      if (!alive) return;
      setItems(r.data.items);
      setUnread(r.data.unread);
      const fresh = r.data.items.filter((n) => !n.readAt);
      await Promise.all(fresh.map((n) => api.post(`/notifications/${n.id}/read`).catch(() => {})));
    }).catch(() => setItems([]));
    return () => { alive = false; };
  }, []);

  const answered = (id, v) => setItems((xs) => xs.map((n) => (n.id === id ? { ...n, answeredAt: new Date().toISOString(), answer: v } : n)));

  return (
    <div data-testid="notifications-page">
      <div className="flex items-center gap-3">
        <span className="relative grid h-11 w-11 place-items-center rounded-full bg-blue-50 text-[#1D4ED8]">
          <Bell className="h-5 w-5" />
          {unread > 0 && <span data-testid="notifications-unread-count" className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>}
        </span>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-600">{unread > 0 ? `${unread} new` : "In-app updates only."}</p>
        </div>
      </div>
      {items === null && <div data-testid="notifications-loading" className="mt-4 space-y-3">{[0, 1].map((k) => <Skeleton key={k} className="h-20 w-full rounded-2xl" />)}</div>}
      {items?.length === 0 && <div data-testid="notifications-empty" className="mt-4 flex flex-col items-center gap-1 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center"><Bell className="h-7 w-7 text-slate-400" /><p className="font-semibold text-slate-800">No notifications yet</p><p className="text-sm text-slate-600">Updates about your reports will appear here.</p></div>}
      <ul className="mt-4 space-y-3">
        {items?.map((n) => (
          <li key={n.id} data-testid={`notification-${n.kind}`} data-notification-id={n.id}
            className={`rounded-2xl border bg-white p-4 shadow-sm ${n.readAt ? "border-[#E2E8F0]" : "border-blue-300"}`}>
            <p className="flex items-center gap-2 text-xs font-semibold capitalize text-slate-500">
              <Bell className="h-3.5 w-3.5" /> {KIND_TITLES[n.kind] || n.kind.replace(/_/g, " ")} · {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
            </p>
            {n.kind === "nearby_issue" ? <NearbyIssue n={n} onVoted={answered} />
              : n.kind.startsWith("closure_") && n.kind !== "closure_rejected" ? <ClosureCheck n={n} onVoted={answered} />
              : <p className="mt-1 text-slate-900" data-testid="notification-text">{n.payload?.text}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
