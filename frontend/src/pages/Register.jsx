import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, MapPin } from "lucide-react";
import { api, errMsg } from "@/lib/api";
import { homeFor, useAuth } from "@/context/AuthContext";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import HomePinPicker from "@/components/maps/HomePinPicker";
import { Footer } from "@/components/common/Footer";
import { DemoBanner } from "@/components/common/DemoBanner";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { useT } from "@/lib/i18n";
import { Logo, fieldCls, primaryBtn } from "@/components/common/ui-bits";

export const CONSENT_TEXT =
  "Your exact location is never shown to other citizens. It is used only to ask you to verify issues near your home.";

export default function Register() {
  const { register, user } = useAuth();
  const { t } = useT();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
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
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoBanner />
      <div className="mx-auto max-w-md px-5 py-6">
        <div className="flex items-center justify-between"><Link to="/" data-testid="register-logo-link"><Logo /></Link><LanguageSwitcher /></div>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-slate-900">{t("reg.title")}</h1>
        <p className="mt-1 text-base text-slate-700">{t("reg.help")}</p>
        <form onSubmit={submit} className="mt-4 space-y-4" data-testid="register-form">
          <input data-testid="register-name-input" className={fieldCls} placeholder={t("reg.name")} aria-label={t("reg.name")} value={form.name} onChange={set("name")} />
          <input data-testid="register-phone-input" className={fieldCls} inputMode="numeric" maxLength={10} placeholder={t("reg.phone")} aria-label={t("reg.phone")}
            value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} />
          <div>
            <input data-testid="register-password-input" className={fieldCls} type="password" placeholder={t("reg.password")} aria-label={t("reg.password")} value={form.password} onChange={set("password")} autoComplete="new-password" />
            {form.password && !pwOk && <p data-testid="register-password-hint" className="mt-1 text-sm text-red-700">{t("reg.pwHint")}</p>}
          </div>

          <div>
            <p className="mb-1 flex items-center gap-2 text-lg font-semibold text-slate-900"><MapPin className="h-5 w-5" /> {t("reg.homeTitle")}</p>
            <p className="mb-2 text-base text-slate-700">{t("reg.homeHelp")}</p>
            <HomePinPicker value={pin} onChange={setPin} />
            <div data-testid="register-ward-display" className="mt-2 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-3 text-sm font-medium text-blue-900">
              <MapPin className="h-4 w-4" />
              {!pin ? t("reg.noPin") : !wardChecked ? t("reg.detecting") : ward ? t("reg.ward", { ward }) : t("reg.outside")}
            </div>
          </div>

          <label className="flex min-h-[56px] items-center justify-between gap-3 rounded-lg border-2 border-slate-200 bg-white px-4 py-3">
            <span className="text-base font-medium text-slate-900">{t("reg.nearby")}</span>
            <Switch data-testid="register-nearby-toggle" checked={optIn} onCheckedChange={setOptIn} />
          </label>

          <label className="flex items-start gap-3 rounded-lg border-2 border-slate-200 bg-white p-4">
            <Checkbox data-testid="register-consent-checkbox" className="mt-1 h-5 w-5" checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
            <span data-testid="register-consent-text" className="text-base leading-relaxed text-slate-700">{t("reg.consent")}</span>
          </label>

          <button data-testid="register-submit-button" type="submit" disabled={!ready || busy} className={primaryBtn}>
            {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t("reg.submit")}
          </button>
        </form>
        <p className="mt-3 text-center text-base text-slate-700">
          {t("reg.have")} <Link to="/login" data-testid="register-login-link" className="font-semibold text-blue-700 underline">{t("nav.login")}</Link>
        </p>
      </div>
      <Footer />
    </div>
  );
}
