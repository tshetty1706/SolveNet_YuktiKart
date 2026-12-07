import { useEffect } from "react";
import { X } from "lucide-react";
import { mediaSrc } from "@/lib/api";
import { useT } from "@/lib/i18n";

export function PhotoLightbox({ url, alt, onClose }) {
  const { t } = useT();
  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} data-testid="photo-lightbox" onClick={(e) => { e.stopPropagation(); onClose(); }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3">
      <button type="button" data-testid="photo-lightbox-close" aria-label={t("feed.close")} onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute right-3 top-3 grid h-12 w-12 place-items-center rounded-full bg-white text-[#0F172A]"><X className="h-6 w-6" /></button>
      <img src={mediaSrc(url)} alt={alt} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
