import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

const coordsText = (loc) => `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`;

export function usePlaceName(loc, tick) {
  const [res, setRes] = useState(null);
  const lat = loc?.lat;
  const lng = loc?.lng;
  const last = useRef(null);

  useEffect(() => {
    if (lat == null) {
      setRes(null);
      return undefined;
    }
    let alive = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const here = { lat, lng };
    if (!last.current || last.current.lat !== lat || last.current.lng !== lng) {
      setRes({ name: coordsText(here), kind: "coordinates", pending: true });
    }
    last.current = here;
    (async () => {
      try {
        const ward = (await api.get("/wards/detect", { params: { lat, lng } })).data.ward;
        if (alive && ward) setRes({ name: `${ward} ward`, kind: "ward", pending: true });
      } catch { /* fall through to coordinates */ }
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${lat}&lon=${lng}`,
          { signal: ctrl.signal, headers: { "Accept-Language": "en" } },
        );
        const j = await r.json();
        const a = j.address || {};
        const parts = [a.road || a.pedestrian || a.neighbourhood, a.suburb || a.city_district || a.neighbourhood, a.city || a.town || a.village || a.county]
          .filter(Boolean);
        const name = [...new Set(parts)].join(", ") || (j.display_name || "").split(",").slice(0, 3).join(",").trim();
        if (alive && name) {
          setRes({ name, kind: "osm", pending: false });
          return;
        }
      } catch { /* never block on geocoding */ }
      if (alive) setRes((p) => (p ? { ...p, pending: false } : p));
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [lat, lng, tick]);

  return res;
}
