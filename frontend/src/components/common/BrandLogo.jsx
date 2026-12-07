import { MapPin } from "lucide-react";
import { useT } from "@/lib/i18n";

export function BrandLogo({ hideTagline = false }) {
  const { t } = useT();
  return (
    <span className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#07833F] text-white"><MapPin className="h-5 w-5" /></span>
      <span className="leading-tight">
        <span className="block text-xl font-extrabold tracking-tight text-[#0F172A]">SolveNet</span>
        <span className={`${hideTagline ? "hidden sm:block" : "block"} text-[11px] font-medium text-[#475569] sm:text-xs`}>{t("home.tagline")}</span>
      </span>
    </span>
  );
}
