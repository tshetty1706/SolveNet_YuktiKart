import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, MapPin, UserPlus, X } from "lucide-react";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";

const linkCls = "inline-flex min-h-[48px] items-center rounded-lg px-3 text-base font-semibold text-[#475569] transition-colors hover:bg-[#E7F7EA] hover:text-[#07833F]";
const loginCls = "inline-flex h-12 items-center justify-center rounded-lg border-2 border-[#07833F] bg-white px-5 text-base font-semibold text-[#07833F] transition-colors hover:bg-[#E7F7EA]";
const signupCls = "inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#07833F] px-5 text-base font-semibold text-white transition-colors hover:bg-[#066932]";

export function HomeNavbar() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const toTop = () => { window.scrollTo({ top: 0, behavior: "smooth" }); setOpen(false); };
  const toHow = () => { document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" }); setOpen(false); };
  const NavLinks = ({ cls }) => (
    <>
      <Link to="/" data-testid="home-nav-home" onClick={toTop} className={cls}>{t("nav.home")}</Link>
      <button type="button" data-testid="home-nav-how" onClick={toHow} className={cls}>{t("nav.how")}</button>
      <Link to="/about" data-testid="home-nav-about" className={cls}>{t("nav.about")}</Link>
    </>
  );
  return (
    <header data-testid="home-navbar" className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-2">
        <Link to="/" data-testid="home-logo" className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#07833F] text-white"><MapPin className="h-5 w-5" /></span>
          <span className="leading-tight">
            <span className="block text-xl font-extrabold tracking-tight text-[#0F172A]">SolveNet</span>
            <span className="hidden text-xs font-medium text-[#475569] sm:block">{t("home.tagline")}</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex"><NavLinks cls={linkCls} /></nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Link to="/login" data-testid="home-nav-login" className={`${loginCls} hidden md:inline-flex`}>{t("nav.login")}</Link>
          <Link to="/register" data-testid="home-nav-signup" className={`${signupCls} hidden md:inline-flex`}><UserPlus className="h-4 w-4" /> {t("nav.signup")}</Link>
          <button type="button" data-testid="home-nav-menu-toggle" aria-label={t("nav.menu")} aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="grid h-12 w-12 place-items-center rounded-lg border border-slate-300 text-[#0F172A] md:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div data-testid="home-nav-mobile-menu" className="flex flex-col gap-1 border-t border-slate-200 bg-white px-5 py-3 md:hidden">
          <NavLinks cls={`${linkCls} w-full`} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link to="/login" data-testid="home-nav-login-mobile" className={loginCls}>{t("nav.login")}</Link>
            <Link to="/register" data-testid="home-nav-signup-mobile" className={signupCls}><UserPlus className="h-4 w-4" /> {t("nav.signup")}</Link>
          </div>
        </div>
      )}
    </header>
  );
}
