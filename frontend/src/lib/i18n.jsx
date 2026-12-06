import { createContext, useCallback, useContext, useMemo, useState } from "react";
import en from "@/locales/en";
import hi from "@/locales/hi";
import mr from "@/locales/mr";

export const LANGS = [{ code: "en", label: "English" }, { code: "hi", label: "हिन्दी" }, { code: "mr", label: "मराठी" }];
const PACKS = { en, hi, mr };
const KEY = "solvenet_lang";
const I18nContext = createContext(null);

const initial = () => {
  try {
    const saved = localStorage.getItem(KEY);
    return PACKS[saved] ? saved : "en";
  } catch {
    return "en";
  }
};

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initial);
  const setLang = useCallback((code) => {
    if (!PACKS[code]) return;
    try { localStorage.setItem(KEY, code); } catch { /* storage unavailable */ }
    document.documentElement.lang = code;
    setLangState(code);
  }, []);
  const t = useCallback((key, vars, fallback) => {
    let s = PACKS[lang][key] ?? en[key] ?? fallback ?? key;
    if (vars) Object.entries(vars).forEach(([k, v]) => { s = s.split(`{${k}}`).join(v); });
    return s;
  }, [lang]);
  const value = useMemo(() => ({ t, lang, setLang }), [t, lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useT = () => useContext(I18nContext);
