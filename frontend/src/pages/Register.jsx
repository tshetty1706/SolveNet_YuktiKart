import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Eye, EyeOff, Info, Loader2, Lock, MapPin, Phone, User, Users } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { homeFor, useAuth } from "@/context/AuthContext";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import HomePinPicker from "@/components/maps/HomePinPicker";
import { AuthShell } from "@/components/common/AuthShell";
import { RegisterIllustration } from "@/components/common/LoginArt";
import { useT } from "@/lib/i18n";

export const CONSENT_TEXT =
  "Your exact location is never shown to other citizens. It is used only to ask you to verify issues near your home.";

const fieldCls = "h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base text-[#0F172A] placeholder:text-slate-500 focus:border-[#07833F] focus:outline-none focus:ring-2 focus:ring-[#07833F]/20";
const iconCls = "pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500";

export default function Register() {
  const { register, user } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [show, setShow] = useState(false);
  const [pin, setPin] = useState(null);
  const [ward, setWard] = useState(null);
  const [wardChecked, setWardChecked] = useState(false);
  const [optIn, setOptIn] = useState(true);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (user) nav(homeFor(user.role), { replace: true });
  }, [user, nav]);

  useEffect(() => {
    if (!pin) return;
    setWardChecked(false);
    const t = setTimeout(() => {
      api.get("/wards/detect", { params: { lat: pin.lat, lng: pin.lng } })
        .then((r) => setWard(r.data.ward))
        .catch(() => setWard(null))
        .finally(() => setWardChecked(true));
    }, 250);
    return () => clearTimeout(t);
  }, [pin]);

  const pwOk = form.password.length >= 8;
  const ready = form.name.trim() && form.phone.length === 10 && pwOk && pin && consent;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await register({ name: form.name, phone: form.phone, password: form.password, homeLat: pin.lat, homeLng: pin.lng, consent, optedInForNearby: optIn });
      toast.success(t("reg.created"));
      nav(homeFor(u.role), { replace: true });
    } catch (err) {
      toast.error(errMsg(err, t("reg.fail")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell logoTestId="register-logo-link" top>
      <div className="w-full max-w-[420px] rounded-[28px] bg-white px-5 pb-6 pt-5 shadow-[0_10px_40px_rgba(7,131,63,0.10)] sm:px-6">
        <RegisterIllustration />
        <h1 className="mt-2 text-center text-3xl font-extrabold tracking-tight text-[#0F172A]">{t("reg.title")}</h1>
        <p className="mt-2 text-center text-base leading-relaxed text-[#475569]">{t("reg.help")}</p>
        <form onSubmit={submit} className="mt-5 space-y-3" data-testid="register-form">
          <div className="relative">
            <User aria-hidden="true" className={iconCls} />
            <input data-testid="register-name-input" className={fieldCls} placeholder={t("reg.name")} aria-label={t("reg.name")} value={form.name} onChange={set("name")} />
          </div>
          <div className="relative">
            <Phone aria-hidden="true" className={iconCls} />
            <input data-testid="register-phone-input" className={fieldCls} inputMode="numeric" maxLength={10} placeholder={t("reg.phone")} aria-label={t("reg.phone")}
              value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} />
          </div>
          <div>
            <div className="relative">
              <Lock aria-hidden="true" className={iconCls} />
              <input data-testid="register-password-input" className={`${fieldCls} pr-12`} type={show ? "text" : "password"} placeholder={t("reg.password")} aria-label={t("reg.password")}
                value={form.password} onChange={set("password")} autoComplete="new-password" />
              <button type="button" data-testid="register-password-toggle" onClick={() => setShow((s) => !s)} aria-label={t(show ? "login.hide" : "login.show")}
                className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:text-[#07833F]">
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {form.password && !pwOk && <p data-testid="register-password-hint" className="mt-1 text-sm text-red-700">{t("reg.pwHint")}</p>}
          </div>

          <div className="pt-1">
            <p className="flex items-center gap-2 text-base font-bold text-[#0F172A]"><MapPin className="h-5 w-5 text-[#07833F]" /> {t("reg.homeTitle")}</p>
            <p className="mb-2 mt-1 text-sm text-[#475569]">{t("reg.homeHelp")}</p>
            <HomePinPicker value={pin} onChange={setPin} variant="green" labels={{ useMine: t("reg.useMine"), dropPin: t("reg.dropPin") }} />
            <div data-testid="register-ward-display" className="mt-3 flex items-center gap-2 rounded-xl border border-[#07833F]/30 bg-[#E7F7EA] px-3 py-3 text-sm font-medium text-[#066932]">
              <Info className="h-4 w-4 shrink-0" />
              {!pin ? t("reg.noPin") : !wardChecked ? t("reg.detecting") : ward ? t("reg.ward", { ward }) : t("reg.outside")}
            </div>
          </div>

          <label className="flex min-h-[52px] items-center gap-3 rounded-xl border border-[#07833F]/40 bg-[#E7F7EA]/60 px-3.5 py-2.5">
            <Users className="h-5 w-5 shrink-0 text-[#07833F]" />
            <span className="flex-1 text-sm font-semibold text-[#0F172A]">{t("reg.nearby")}</span>
            <Switch data-testid="register-nearby-toggle" checked={optIn} onCheckedChange={setOptIn} className="data-[state=checked]:bg-[#07833F]" />
          </label>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
            <Checkbox data-testid="register-consent-checkbox" className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 data-[state=checked]:border-[#07833F] data-[state=checked]:bg-[#07833F]" checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
            <span data-testid="register-consent-text" className="text-sm leading-relaxed text-[#475569]">{t("reg.consent")}</span>
          </label>

          <button data-testid="register-submit-button" type="submit" disabled={!ready || busy}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#07833F] text-base font-bold text-white transition-colors hover:bg-[#066932] disabled:cursor-not-allowed disabled:bg-[#07833F]/60">
            {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t("reg.submit")}
          </button>
        </form>
        <p className="mt-4 text-center text-base text-[#475569]">
          {t("reg.have")} <Link to="/login" data-testid="register-login-link" className="font-bold text-[#07833F] underline underline-offset-2">{t("login.submit")}</Link>
        </p>
      </div>
    </AuthShell>
  );
}
