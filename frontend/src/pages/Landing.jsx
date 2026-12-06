import { Link } from "react-router-dom";
import { Camera, ScanSearch, UserCheck, LogIn, UserPlus } from "lucide-react";
import { Logo, primaryBtn, outlineBtn } from "@/components/common/ui-bits";
import { Footer } from "@/components/common/Footer";
import { DemoBanner } from "@/components/common/DemoBanner";
import { HeroGraphic } from "@/components/common/HeroGraphic";

const STEPS = [
  { n: "01", icon: Camera, title: "Snap & locate", desc: "Photo and GPS from your phone place the issue on the map and in the right ward." },
  { n: "02", icon: ScanSearch, title: "Triage & route", desc: "Reports are checked, de-duplicated, routed to the right department and ranked by priority. The AI is our own models, trained from scratch during this hackathon. Demo data." },
  { n: "03", icon: UserCheck, title: "Human decides, you verify", desc: "An officer confirms and assigns the fix. Neighbours then verify the repair before the ticket closes." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoBanner />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold text-[#1D4ED8]">
          <Link to="/about" data-testid="landing-header-about" className="inline-flex min-h-[48px] items-center px-3 underline-offset-4 hover:underline">About</Link>
          <Link to="/login" data-testid="landing-header-login" className="inline-flex min-h-[48px] items-center px-3 underline-offset-4 hover:underline">Log in</Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-5xl gap-8 px-5 pb-10 pt-6 md:grid-cols-2 md:items-center">
        <div className="sn-rise">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Kalyan · Thane · Mumbai · Dombivli</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Civic complaints, triaged and verified.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-700">
            SolveNet sits after complaint intake: it turns citizen reports into verified, geo-routed, priority-ranked incidents. A human officer decides. Neighbours verify the fix.
          </p>
          <div className="mt-6 flex max-w-sm flex-col gap-3">
            <Link to="/register" data-testid="landing-register-button" className={primaryBtn}>
              <UserPlus className="h-5 w-5" /> Register as a citizen
            </Link>
            <Link to="/login" data-testid="landing-login-button" className={outlineBtn}>
              <LogIn className="h-5 w-5" /> Log in
            </Link>
          </div>
        </div>
        <HeroGraphic className="h-auto w-full rounded-2xl shadow-lg sn-rise" />
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-10" data-testid="explainer-steps">
        <h2 className="mb-4 text-2xl font-bold text-slate-900">How it works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.n} data-testid={`explainer-step-${s.n}`} className="sn-rise rounded-xl border border-slate-200 bg-white p-5 shadow-sm" style={{ animationDelay: `${i * 100}ms` }}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-blue-700">{s.n}</span>
                <s.icon className="h-6 w-6 text-[#1D4ED8]" />
              </div>
              <h3 className="mt-3 text-xl font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-xs text-slate-500">
          Prototype with demo data. Accounts use phone + password and are not OTP-verified yet. Reports are "Ready for Authority Review" – nothing is submitted to any government system.
        </p>
      </section>
      <Footer />
    </div>
  );
}
