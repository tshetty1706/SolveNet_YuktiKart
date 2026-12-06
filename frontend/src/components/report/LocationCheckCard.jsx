import { useEffect, useRef } from "react";
import L from "leaflet";
import { AlertTriangle, CheckCircle2, Loader2, LocateFixed, MapPin } from "lucide-react";

export const SOURCE_LABELS = { gps: "GPS", pin: "Map pin", simulated: "Simulated" };

const icon = L.divIcon({
  className: "",
  html: '<div class="sn-pin" style="width:20px;height:20px;background:#1D4ED8"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export function MiniMap({ lat, lng, accuracy }) {
  const el = useRef(null);
  const st = useRef({});

  useEffect(() => {
    const map = L.map(el.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false }).setView([lat, lng], 17);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
    st.current = { map, marker: L.marker([lat, lng], { icon }).addTo(map), circle: L.circle([lat, lng], { radius: 0, color: "#1D4ED8", weight: 1, fillOpacity: 0.12 }).addTo(map) };
    return () => map.remove();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    const { map, marker, circle } = st.current;
    if (!map) return;
    marker.setLatLng([lat, lng]);
    circle.setLatLng([lat, lng]);
    circle.setRadius(accuracy || 0);
    if (accuracy && accuracy > 0) map.fitBounds(circle.getBounds(), { maxZoom: 18, padding: [10, 10] });
    else map.setView([lat, lng], 17);
  }, [lat, lng, accuracy]);

  return <div ref={el} data-testid="location-mini-map" className="mt-3 h-40 w-full rounded-lg border border-slate-300" />;
}

export function LocationCheckCard({ id, loc, place, status, onRecheck, weakText }) {
  const acc = loc?.accuracy;
  const measured = loc && acc != null && loc.source !== "pin";
  return (
    <div data-testid={`location-card-${id}`} className="rounded-xl border-2 border-blue-200 bg-white p-4">
      {!loc ? (
        <p data-testid={`location-pending-${id}`} className="flex items-center gap-2 text-sm font-medium text-slate-700">
          {status === "locating" ? <><Loader2 className="h-4 w-4 animate-spin" /> Getting your location…</> : <><MapPin className="h-4 w-4" /> No location yet. Drop and confirm a pin below.</>}
        </p>
      ) : (
        <>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Location check</p>
          <p data-testid={`location-place-name-${id}`} className="mt-1 text-base font-semibold text-slate-900">
            You are currently at: {place?.name || "…"}
          </p>
          <p data-testid={`location-source-${id}`} className="mt-1 text-sm text-slate-700">Source: {SOURCE_LABELS[loc.source]}</p>
          {measured ? (
            <>
              <p data-testid={`location-accuracy-${id}`} className="text-sm text-slate-700">GPS accuracy about {Math.round(acc)} m</p>
              {acc <= 20 && <p data-testid={`gps-quality-${id}`} className="mt-1 flex items-center gap-1 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Good GPS signal</p>}
              {acc > 20 && acc <= 50 && <p data-testid={`gps-quality-${id}`} className="mt-1 flex items-center gap-1 text-sm font-semibold text-amber-700"><CheckCircle2 className="h-4 w-4" /> Fair GPS signal</p>}
              {acc > 50 && (
                <p data-testid={`gps-weak-warning-${id}`} className="mt-2 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {weakText || `GPS signal is weak (about ${Math.round(acc)} m). Move to open sky for a better fix. You can still send; the report will be marked low location confidence.`}
                </p>
              )}
            </>
          ) : (
            <p data-testid={`location-accuracy-${id}`} className="text-sm text-slate-700">Pin placed manually (no GPS accuracy)</p>
          )}
          <MiniMap lat={loc.lat} lng={loc.lng} accuracy={measured ? acc : 0} />
        </>
      )}
      <button type="button" data-testid={`location-recheck-button-${id}`} onClick={onRecheck}
        className="mt-3 inline-flex h-12 items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
        <LocateFixed className="h-4 w-4" /> Check my location again
      </button>
    </div>
  );
}
