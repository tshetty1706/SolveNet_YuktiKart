import { Link } from "react-router-dom";
import { ArrowLeft, Construction, ImageOff } from "lucide-react";

export const PhotoPlaceholder = ({ label = "Placeholder – photo", className = "h-32" }) => (
  <div
    data-testid="photo-placeholder"
    className={`flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-400 bg-slate-200 p-3 text-center font-mono text-xs uppercase tracking-wider text-slate-600 ${className}`}
  >
    <ImageOff className="h-5 w-5" />
    {label}
  </div>
);

export const ComingSoon = ({ title, phase = "a later phase", bullets = [], backTo, backLabel = "Back to home", testid = "coming-soon" }) => (
  <div data-testid={testid} className="rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 sn-rise">
    <span className="inline-flex items-center gap-1.5 rounded bg-amber-100 px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-amber-900">
      <Construction className="h-3.5 w-3.5" /> Coming in {phase}
    </span>
    <h2 className="mt-3 text-2xl font-bold text-slate-900">{title}</h2>
    {bullets.length > 0 && (
      <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">
        {bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    )}
    {backTo && (
      <Link
        to={backTo}
        data-testid="coming-soon-back"
        className="mt-5 inline-flex h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4" /> {backLabel}
      </Link>
    )}
  </div>
);
