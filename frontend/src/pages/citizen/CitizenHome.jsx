import { Link } from "react-router-dom";
import { AlertTriangle, ClipboardList, MapPinned, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ComingSoon } from "@/components/common/Placeholders";

const BIG = [
  { to: "/citizen/report", id: "report", title: "Report an issue", sub: "Pothole, garbage, waterlogging, leak", icon: AlertTriangle, cls: "bg-red-600 hover:bg-red-700" },
  { to: "/citizen/track", id: "track", title: "Track my issue", sub: "See where your report stands", icon: ClipboardList, cls: "bg-[#0D2C54] hover:bg-[#091F3C]" },
  { to: "/citizen/feed", id: "feed", title: "Nearby feed", sub: "Issues close to your home pin", icon: MapPinned, cls: "bg-slate-800 hover:bg-slate-900" },
];

export function CitizenHome() {
  const { user } = useAuth();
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
        <p className="mt-1 text-sm text-slate-600">Your reports will be listed here once reporting is available (later phase).</p>
      </section>
    </div>
  );
}

export const ReportPlaceholder = () => (
  <ComingSoon testid="placeholder-report" title="Report an issue" phase="Phase 2"
    bullets={["Live in-app camera and GPS", "AI category suggestion (mock until models arrive)", "Tracking ID and in-app updates"]} backTo="/citizen" />
);
export const TrackPlaceholder = () => (
  <ComingSoon testid="placeholder-track" title="Track my issue" phase="a later phase"
    bullets={["Status timeline with photos", "Plain-language reasons for every decision", "How many neighbours reported the same issue"]} backTo="/citizen" />
);
export const FeedPlaceholder = () => (
  <ComingSoon testid="placeholder-feed" title="Nearby feed" phase="a later phase"
    bullets={["Issues within your neighbour radius", "Confirm / not present / cannot verify buttons", "Before and after photos of fixed issues"]} backTo="/citizen" />
);
export const NotificationsPlaceholder = () => (
  <ComingSoon testid="placeholder-notifications" title="Notifications" phase="a later phase"
    bullets={["In-app updates only (no WhatsApp or SMS)", "Verification requests for nearby issues"]} backTo="/citizen" />
);
