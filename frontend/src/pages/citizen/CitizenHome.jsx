import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { AlertTriangle, ClipboardList, MapPinned, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, mediaSrc } from "@/lib/api";
import { CATEGORY_LABELS, CITIZEN_STATUS_LABELS, STATUS_LABELS } from "@/lib/civic";
import { ComingSoon, PhotoPlaceholder } from "@/components/common/Placeholders";

const BIG = [
  { to: "/citizen/report", id: "report", title: "Report an issue", sub: "Pothole, garbage, waterlogging, leak", icon: AlertTriangle, cls: "bg-red-600 hover:bg-red-700" },
  { to: "/citizen/track", id: "track", title: "Track my issue", sub: "See where your report stands", icon: ClipboardList, cls: "bg-[#0D2C54] hover:bg-[#091F3C]" },
  { to: "/citizen/feed", id: "feed", title: "Nearby feed", sub: "Issues close to your home pin", icon: MapPinned, cls: "bg-slate-800 hover:bg-slate-900" },
];

export function CitizenHome() {
  const { user } = useAuth();
  const [reports, setReports] = useState(null);
  useEffect(() => {
    api.get("/reports/mine").then((r) => setReports(r.data.items)).catch(() => setReports([]));
  }, []);
  return (
    <div>
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Citizen home</p>
      <h1 data-testid="citizen-welcome" className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Hello, {user?.name?.split(" ")[0]}</h1>
      <div className="mt-5 space-y-4">
        {BIG.map((b, i) => (
          <Link key={b.id} to={b.to} data-testid={`citizen-big-button-${b.id}`}
            className={`sn-rise flex min-h-[96px] items-center gap-4 rounded-2xl px-5 py-4 text-white shadow-md transition-colors ${b.cls}`} style={{ animationDelay: `${i * 80}ms` }}>
            <b.icon className="h-9 w-9 shrink-0" />
            <span className="flex-1">
              <span className="block text-xl font-bold">{b.title}</span>
              <span className="block text-sm opacity-90">{b.sub}</span>
            </span>
            <ChevronRight className="h-6 w-6 opacity-80" />
          </Link>
        ))}
      </div>
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4" data-testid="my-reports-section">
        <h2 className="text-lg font-semibold text-slate-900">My reports</h2>
        {reports === null && <p className="mt-1 text-sm text-slate-600">Loading…</p>}
        {reports?.length === 0 && <p data-testid="my-reports-empty" className="mt-1 text-sm text-slate-600">You have not reported anything yet.</p>}
        <ul className="mt-2 space-y-3">
          {reports?.map((r) => (
            <li key={r.id} data-testid={`my-report-${r.id}`} className="flex gap-3 rounded-lg border border-slate-200 p-2">
              {r.mediaUrl ? <img src={mediaSrc(r.mediaUrl)} alt="" className="h-16 w-16 rounded-md object-cover" /> : <PhotoPlaceholder label={r.photoLabel || "Placeholder"} className="h-16 w-16 shrink-0 !p-1 text-[8px]" />}
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-bold text-slate-900">{r.id}</p>
                <p className="truncate text-sm text-slate-700">{CATEGORY_LABELS[r.category] || r.category} · {r.placeName}</p>
                <p className="text-xs text-slate-500">{CITIZEN_STATUS_LABELS[r.status] || STATUS_LABELS[r.status] || r.status} · {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export const TrackPlaceholder = () => (
  <ComingSoon testid="placeholder-track" title="Track my issue" phase="a later phase"
    bullets={["Status timeline with photos", "Plain-language reasons for every decision", "How many neighbours reported the same issue"]} backTo="/citizen" />
);
export const FeedPlaceholder = () => (
  <ComingSoon testid="placeholder-feed" title="Nearby feed" phase="a later phase"
    bullets={["Issues within your neighbour radius", "Confirm / not present / cannot verify buttons", "Before and after photos of fixed issues"]} backTo="/citizen" />
);
