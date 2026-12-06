import { useEffect, useRef } from "react";
import L from "leaflet";
import { AlertTriangle, CheckCircle2, Loader2, LocateFixed, MapPin } from "lucide-react";
import { useT } from "@/lib/i18n";

export const SOURCE_LABELS = { gps: "GPS", pin: "Map pin", simulated: "Simulated" };

const icon = L.divIcon({
  className: "",
  html: '<div class="sn-pin" style="width:24px;height:24px;background:#1D4ED8"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

export function MiniMap({ lat, lng, accuracy }) {
  const el = useRef(null);
  const st = useRef({});

  useEffect(() => {
    const map = L.map(el.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false }).setView([lat, lng], 17);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
    st.current = { map, marker: L.marker([lat, lng], { icon }).addTo(map), circle: L.circle([lat, lng], { radius: 0, color: "#1D4ED8", weight: 1, fillOpacity: 0.12 }).addTo(map) };
    const fix = () => map.invalidateSize();
    const timers = [setTimeout(fix, 50), setTimeout(fix, 400), setTimeout(fix, 900)];
    return () => { timers.forEach(clearTimeout); map.remove(); };
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    const { map, marker, circle } = st.current;
    if (!map) return;
    map.invalidateSize();
    marker.setLatLng([lat, lng]);
    circle.setLatLng([lat, lng]);
    circle.setRadius(accuracy || 0);
    if (accuracy && accuracy > 0) map.fitBounds(circle.getBounds(), { maxZoom: 18, padding: [10, 10] });
    else map.setView([lat, lng], 17);
    map.panTo([lat, lng], { animate: false });
  }, [lat, lng, accuracy]);

  return <div ref={el} data-testid="location-mini-map" className="relative z-0 mt-3 h-56 w-full rounded-lg border border-slate-300" />;
}

export function LocationCheckCard({ id, loc, place, status, onRecheck, weakText }) {
  const { t } = useT();
  const acc = loc?.accuracy;
  const measured = loc && acc != null && loc.source !== "pin";
  return (
    <div data-testid={`location-card-${id}`} className="rounded-xl border-2 border-blue-200 bg-white p-4">
      {!loc ? (
        <p data-testid={`location-pending-${id}`} className="flex items-center gap-2 text-base font-medium text-slate-800">
          {status === "locating" ? <><Loader2 className="h-5 w-5 animate-spin" /> {t("loc.locating")}</> : <><MapPin className="h-5 w-5" /> {t("loc.none")}</>}
        </p>
      ) : (
        <>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600"><MapPin className="h-4 w-4" /> {t("loc.title")}</p>
          <p data-testid={`location-place-name-${id}`} className="mt-1 text-lg font-semibold text-slate-900">
            {t("loc.at", { place: place?.name || "…" })}
          </p>
          <p data-testid={`location-source-${id}`} className="mt-1 text-base text-slate-700">{t("loc.source", { source: t(`src.${loc.source}`, null, SOURCE_LABELS[loc.source]) })}</p>
          {measured ? (
            <>
              <p data-testid={`location-accuracy-${id}`} className="text-base text-slate-700">{t("loc.acc", { m: Math.round(acc) })}</p>
              {acc <= 20 && <p data-testid={`gps-quality-${id}`} className="mt-1 flex items-center gap-1 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> {t("loc.good")}</p>}
              {acc > 20 && acc <= 50 && <p data-testid={`gps-quality-${id}`} className="mt-1 flex items-center gap-1 text-sm font-semibold text-amber-700"><CheckCircle2 className="h-4 w-4" /> {t("loc.fair")}</p>}
              {acc > 50 && (
                <p data-testid={`gps-weak-warning-${id}`} className="mt-2 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {weakText || t("loc.weak", { m: Math.round(acc) })}
                </p>
              )}
            </>
          ) : (
            <p data-testid={`location-accuracy-${id}`} className="text-base text-slate-700">{t("loc.pinManual")}</p>
          )}
          <MiniMap lat={loc.lat} lng={loc.lng} accuracy={measured ? acc : 0} />
        </>
      )}
      <button type="button" data-testid={`location-recheck-button-${id}`} onClick={onRecheck}
        className="mt-3 inline-flex h-12 items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 hover:bg-slate-50">
        <LocateFixed className="h-4 w-4" /> {t("loc.again")}
      </button>
    </div>
  );
}
