import { useState } from "react";
import { FlaskConical, X } from "lucide-react";
import { useConfig } from "@/lib/useConfig";
import { useT } from "@/lib/i18n";

const KEY = "solvenet_demo_banner_hidden";

export function DemoBanner() {
  const cfg = useConfig();
  const { t } = useT();
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } });
  if (!cfg?.DEMO_MODE || hidden) return null;
  const hide = () => { try { sessionStorage.setItem(KEY, "1"); } catch { /* storage unavailable */ } setHidden(true); };
  return (
    <div data-testid="demo-mode-banner" role="status" className="flex items-center gap-2 bg-amber-100 py-0.5 pl-3 pr-1 text-xs font-semibold text-amber-950">
      <FlaskConical className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 py-1 text-center">{t("banner.text")}</span>
      <button type="button" data-testid="demo-banner-dismiss" onClick={hide} aria-label={t("banner.dismiss")} className="grid h-12 w-12 shrink-0 place-items-center rounded hover:bg-amber-200"><X className="h-4 w-4" /></button>
    </div>
  );
}
