import { Languages } from "lucide-react";
import { LANGS, useT } from "@/lib/i18n";

export function LanguageSwitcher({ light = false, compact = false }) {
  const { lang, setLang, t } = useT();
  return (
    <label className={`inline-flex h-12 items-center ${compact ? "gap-1 px-1.5 sm:gap-1.5 sm:px-2" : "gap-1.5 px-2"} rounded-lg border text-sm font-semibold ${light ? "border-white/40 text-white" : "border-slate-300 bg-white text-slate-800"}`}>
      <Languages className={`h-4 w-4 shrink-0 ${compact ? "hidden sm:block" : ""}`} aria-hidden="true" />
      <span className="sr-only">{t("lang.label")}</span>
      <select data-testid="language-switcher" aria-label={t("lang.label")} value={lang} onChange={(e) => setLang(e.target.value)}
        className={`h-10 bg-transparent text-sm font-semibold focus:outline-none ${light ? "[&>option]:text-slate-900" : ""}`}>
        {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </label>
  );
}
