import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown, Eye, EyeOff, Loader2, Lock, LogIn, Phone, Users } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { homeFor, useAuth } from "@/context/AuthContext";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { BrandLogo } from "@/components/common/BrandLogo";
import { LoginIllustration, LoginWaves } from "@/components/common/LoginArt";
import { useT } from "@/lib/i18n";

const ROLE_STYLE = {
  citizen: "bg-emerald-100 text-emerald-800",
  admin: "bg-blue-100 text-blue-800",
  worker: "bg-amber-100 text-amber-800",
};

const fieldCls = "h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base text-[#0F172A] placeholder:text-slate-500 focus:border-[#07833F] focus:outline-none focus:ring-2 focus:ring-[#07833F]/20";

export default function Login() {
  const { login, user } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState([]);

  useEffect(() => {
    api.get("/config/public").then((r) => setDemo(r.data.demoAccounts || [])).catch(() => {});
  }, []);
  useEffect(() => {
    if (user) nav(homeFor(user.role), { replace: true });
  }, [user, nav]);

  const doLogin = async (p, pw) => {
    setBusy(true);
    try {
      const u = await login(p, pw);
      nav(homeFor(u.role), { replace: true });
    } catch (e) {
      toast.error(errMsg(e, t("login.fail")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-[#F3FAF6] via-[#F5FAFD] to-[#EEF8F2]">
      <LoginWaves />
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link to="/" data-testid="login-logo-link"><BrandLogo /></Link>
        <LanguageSwitcher />
      </header>
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2">
        <div className="w-full max-w-[368px] rounded-[28px] bg-white px-5 pb-6 pt-5 shadow-[0_10px_40px_rgba(7,131,63,0.10)] sm:px-6">
          <LoginIllustration />
          <h1 className="mt-2 text-center text-3xl font-extrabold tracking-tight text-[#0F172A]">{t("login.title")}</h1>
          <p className="mt-2 text-center text-base leading-relaxed text-[#475569]">{t("login.help")}</p>
          <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); doLogin(phone, password); }} data-testid="login-form">
            <div className="relative">
              <Phone aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input data-testid="login-phone-input" className={fieldCls} inputMode="numeric" maxLength={10} placeholder={t("login.phone")} aria-label={t("login.phone")}
                value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} autoComplete="username" />
            </div>
            <div className="relative">
              <Lock aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input data-testid="login-password-input" className={`${fieldCls} pr-12`} type={show ? "text" : "password"} placeholder={t("login.password")} aria-label={t("login.password")}
                value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <button type="button" data-testid="login-password-toggle" onClick={() => setShow((s) => !s)} aria-label={t(show ? "login.hide" : "login.show")}
                className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:text-[#07833F]">
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <button data-testid="login-submit-button" type="submit" disabled={busy || phone.length < 10 || !password}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#07833F] text-base font-bold text-white transition-colors hover:bg-[#066932] disabled:cursor-not-allowed disabled:bg-[#07833F]/60">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />} {t("login.submit")}
            </button>
          </form>
          <p className="mt-4 text-center text-base text-[#475569]">
            {t("login.new")} <Link to="/register" data-testid="login-register-link" className="font-bold text-[#07833F] underline underline-offset-2">{t("login.register")}</Link>
          </p>

          {demo.length > 0 && (
            <details className="group mt-4 rounded-xl border border-[#07833F]/40 bg-[#E7F7EA]/60" data-testid="demo-accounts">
              <summary data-testid="demo-accounts-toggle" className="flex min-h-[52px] cursor-pointer list-none items-center gap-2.5 px-3.5 text-xs font-bold uppercase tracking-[0.12em] text-[#0F172A] [&::-webkit-details-marker]:hidden">
                <Users className="h-5 w-5 shrink-0 text-[#07833F]" />
                <span className="flex-1">{t("login.demo")}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-600 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-2 p-3 pt-0">
                {demo.map((a) => (
                  <button key={a.phone} type="button" disabled={busy} onClick={() => doLogin(a.phone, a.password)}
                    data-testid={`demo-login-${a.role}-${a.phone}`}
                    className="flex min-h-[60px] w-full items-center justify-between gap-2 rounded-xl border border-[#07833F]/40 bg-white px-3 py-2.5 text-left transition-colors hover:border-[#07833F] hover:bg-[#E7F7EA]">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-[#0F172A]">{a.label}</span>
                      <span className="block font-mono text-xs text-slate-500">{a.phone} · {a.password}</span>
                    </span>
                    <span className={`shrink-0 rounded px-2 py-1 font-mono text-xs font-bold uppercase ${ROLE_STYLE[a.role]}`}>{a.role}</span>
                  </button>
                ))}
              </div>
            </details>
          )}
        </div>
      </main>
    </div>
  );
}
