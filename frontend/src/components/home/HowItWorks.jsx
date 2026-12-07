import { ArrowRight, Camera, CheckCircle2, FileCheck2, Wrench } from "lucide-react";
import { useT } from "@/lib/i18n";

const STEPS = [
  { n: 1, icon: Camera }, { n: 2, icon: FileCheck2 }, { n: 3, icon: Wrench }, { n: 4, icon: CheckCircle2 },
];

export function HowItWorks() {
  const { t } = useT();
  return (
    <section id="how-it-works" data-testid="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-14">
      <h2 className="text-center text-3xl font-extrabold tracking-tight text-[#0F172A]">{t("home.how.h")}</h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-base text-[#475569]">{t("home.how.sub")}</p>
      <div className="mt-10 grid gap-6 lg:grid-cols-4 lg:gap-10">
        {STEPS.map(({ n, icon: Icon }) => (
          <div key={n} data-testid={`how-step-${n}`} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="absolute -left-2 -top-3 grid h-9 w-9 place-items-center rounded-full bg-[#07833F] text-base font-bold text-white">{n}</span>
            <span className="grid h-14 w-14 place-items-center rounded-xl bg-[#E7F7EA] text-[#07833F]"><Icon className="h-7 w-7" /></span>
            <h3 className="mt-4 text-xl font-bold text-[#0F172A]">{t(`home.how.${n}.h`)}</h3>
            <p className="mt-1 text-base leading-relaxed text-[#475569]">{t(`home.how.${n}.p`)}</p>
            {n < 4 && <ArrowRight aria-hidden="true" className="absolute -right-8 top-1/2 hidden h-6 w-6 -translate-y-1/2 text-[#07833F] lg:block" />}
          </div>
        ))}
      </div>
    </section>
  );
}
