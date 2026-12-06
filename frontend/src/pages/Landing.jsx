import { Link } from "react-router-dom";
import { Camera, ScanSearch, UserCheck, LogIn, UserPlus } from "lucide-react";
import { Logo, primaryBtn, outlineBtn } from "@/components/common/ui-bits";
import { Footer } from "@/components/common/Footer";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";
import { DemoBanner } from "@/components/common/DemoBanner";
import { HeroGraphic } from "@/components/common/HeroGraphic";

const STEPS = [
  { n: "01", icon: Camera, k: "s1" },
  { n: "02", icon: ScanSearch, k: "s2" },
  { n: "03", icon: UserCheck, k: "s3" },
];

export default function Landing() {
  const { t } = useT();
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoBanner />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Logo />
        <nav className="flex items-center gap-1 text-base font-semibold text-[#1D4ED8]">
          <LanguageSwitcher />
          <Link to="/about" data-testid="landing-header-about" className="inline-flex min-h-[48px] items-center px-3 underline-offset-4 hover:underline">{t("nav.about")}</Link>
          <Link to="/login" data-testid="landing-header-login" className="inline-flex min-h-[48px] items-center px-3 underline-offset-4 hover:underline">{t("nav.login")}</Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-5xl gap-8 px-5 pb-6 pt-4 md:grid-cols-2 md:items-center md:pb-4 md:pt-2">
        <div className="sn-rise">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{t("land.kicker")}</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-3xl lg:text-4xl">
            {t("land.title")}
          </h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-700">
            {t("land.sub")}
          </p>
          <div className="mt-5 flex max-w-sm flex-col gap-3">
            <Link to="/register" data-testid="landing-register-button" className={primaryBtn}>
              <UserPlus className="h-5 w-5" /> {t("land.register")}
            </Link>
            <Link to="/login" data-testid="landing-login-button" className={outlineBtn}>
              <LogIn className="h-5 w-5" /> {t("land.login")}
            </Link>
          </div>
        </div>
        <HeroGraphic className="h-auto w-full rounded-2xl shadow-lg sn-rise" />
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-6" data-testid="explainer-steps">
        <h2 className="mb-3 text-2xl font-bold text-slate-900">{t("land.how")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.n} data-testid={`explainer-step-${s.n}`} className="sn-rise rounded-xl border border-slate-200 bg-white p-5 shadow-sm" style={{ animationDelay: `${i * 100}ms` }}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-blue-700">{s.n}</span>
                <s.icon className="h-6 w-6 text-[#1D4ED8]" />
              </div>
              <h3 className="mt-3 text-xl font-semibold text-slate-900">{t(`land.${s.k}.title`)}</h3>
              <p className="mt-1 text-base leading-relaxed text-slate-700">{t(`land.${s.k}.desc`)}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-slate-600">{t("land.note")}</p>
      </section>
      <Footer />
    </div>
  );
}
