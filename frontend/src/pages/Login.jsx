import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ChevronDown, Loader2 } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { homeFor, useAuth } from "@/context/AuthContext";
import { Footer } from "@/components/common/Footer";
import { DemoBanner } from "@/components/common/DemoBanner";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";
import { Logo, fieldCls, primaryBtn } from "@/components/common/ui-bits";

const ROLE_STYLE = {
  citizen: "bg-emerald-100 text-emerald-800",
  admin: "bg-blue-100 text-blue-800",
  worker: "bg-amber-100 text-amber-800",
};

export default function Login() {
  const { login, user } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoBanner />
      <div className="mx-auto max-w-md px-5 py-6">
        <div className="flex items-center justify-between"><Link to="/" data-testid="login-logo-link"><Logo /></Link><LanguageSwitcher /></div>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-slate-900">{t("login.title")}</h1>
        <p className="mt-1 text-base text-slate-700">{t("login.help")}</p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => { e.preventDefault(); doLogin(phone, password); }}
          data-testid="login-form"
        >
          <input data-testid="login-phone-input" className={fieldCls} inputMode="numeric" maxLength={10} placeholder={t("login.phone")} aria-label={t("login.phone")}
            value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} autoComplete="username" />
          <input data-testid="login-password-input" className={fieldCls} type="password" placeholder={t("login.password")} aria-label={t("login.password")}
            value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          <button data-testid="login-submit-button" type="submit" disabled={busy || phone.length < 10 || !password} className={primaryBtn}>
            {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t("login.submit")}
          </button>
        </form>
        <p className="mt-3 text-center text-base text-slate-700">
          {t("login.new")} <Link to="/register" data-testid="login-register-link" className="font-semibold text-blue-700 underline">{t("login.register")}</Link>
        </p>

        {demo.length > 0 && (
          <details className="group mt-8 rounded-xl border-2 border-slate-200 bg-white" data-testid="demo-accounts">
            <summary data-testid="demo-accounts-toggle" className="flex min-h-[56px] cursor-pointer list-none items-center justify-between px-4 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 [&::-webkit-details-marker]:hidden">
              {t("login.demo")} <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-3 p-3 pt-0">
              {demo.map((a) => (
                <button key={a.phone} type="button" disabled={busy} onClick={() => doLogin(a.phone, a.password)}
                  data-testid={`demo-login-${a.role}-${a.phone}`}
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-blue-700">
                  <span>
                    <span className="block font-semibold text-slate-900">{a.label}</span>
                    <span className="block font-mono text-xs text-slate-500">{a.phone} · {a.password}</span>
                  </span>
                  <span className={`rounded px-2 py-1 font-mono text-xs font-bold uppercase ${ROLE_STYLE[a.role]}`}>{a.role}</span>
                </button>
              ))}
            </div>
          </details>
        )}
      </div>
      <Footer />
    </div>
  );
}
