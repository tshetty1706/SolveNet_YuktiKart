import { Camera, MapPin, ListChecks, Send, Check } from "lucide-react";
import { useT } from "@/lib/i18n";

const STEPS = [
  { k: "photo", icon: Camera },
  { k: "location", icon: MapPin },
  { k: "details", icon: ListChecks },
  { k: "send", icon: Send },
];

export function ReportSteps({ current }) {
  const { t } = useT();
  return (
    <ol data-testid="report-steps" aria-label={t("rep.help")} className="mt-4 grid grid-cols-4 gap-1">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const on = n === current;
        return (
          <li key={s.k} data-testid={`report-step-${s.k}`} aria-current={on ? "step" : undefined} className="flex flex-col items-center gap-1 text-center">
            <span className={`grid h-11 w-11 place-items-center rounded-full border-2 text-base font-bold ${done ? "border-emerald-700 bg-emerald-700 text-white" : on ? "border-[#1D4ED8] bg-[#1D4ED8] text-white" : "border-slate-300 bg-white text-slate-600"}`}>
              {done ? <Check className="h-5 w-5" /> : <s.icon className="h-5 w-5" />}
            </span>
            <span className={`text-sm font-semibold ${on ? "text-slate-900" : "text-slate-600"}`}>{n} {t(`step.${s.k}`)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function StepHeading({ n, icon: Icon, title, help }) {
  return (
    <div className="mb-2">
      <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1D4ED8] text-base text-white">{n}</span><Icon className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" /> {title}</h2>
      {help && <p className="mt-1 text-base text-slate-700">{help}</p>}
    </div>
  );
}
