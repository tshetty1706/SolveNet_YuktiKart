import { useEffect, useRef } from "react";
import L from "leaflet";

const makeIcon = (color) => L.divIcon({
  className: "",
  html: `<div class="sn-pin" style="width:28px;height:28px;background:${color}"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export default function HomePinPicker({ value, onChange, center = [19.2402, 73.15], variant = "default", labels }) {
  const green = variant === "green";
  const el = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  const place = (lat, lng) => {
    if (marker.current) marker.current.setLatLng([lat, lng]);
    else marker.current = L.marker([lat, lng], { icon: makeIcon(green ? "#07833F" : "#1D4ED8"), draggable: true }).addTo(map.current).on("dragend", (e) => {
      const p = e.target.getLatLng();
      cb.current({ lat: p.lat, lng: p.lng });
    });
    cb.current({ lat, lng });
  };

  useEffect(() => {
    map.current = L.map(el.current).setView(center, 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map.current);
    map.current.on("click", (e) => place(e.latlng.lat, e.latlng.lng));
    window.__pickerPlaceAtCentre = () => {
      const c = map.current.getCenter();
      place(c.lat, c.lng);
    };
    return () => {
      delete window.__pickerPlaceAtCentre;
      map.current.remove();
      marker.current = null;
    };
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (value && !marker.current) place(value.lat, value.lng);
    // eslint-disable-next-line
  }, [value]);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      map.current.setView([pos.coords.latitude, pos.coords.longitude], 17);
      place(pos.coords.latitude, pos.coords.longitude);
    });
  };

  const btnCls = green
    ? "h-12 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0F172A] hover:bg-[#E7F7EA]"
    : "h-12 rounded-lg border-2 border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50";
  return (
    <div>
      <div ref={el} data-testid="home-pin-map" className={green ? "relative isolate z-0 h-64 w-full overflow-hidden rounded-xl border border-slate-300" : "h-64 w-full rounded-lg border-2 border-slate-300"} />
      <div className={green ? "mt-2 flex flex-wrap gap-2 [&>button]:min-w-0 [&>button]:flex-1" : "mt-2 flex flex-wrap gap-2"}>
        <button type="button" data-testid="pin-use-my-location" onClick={useMyLocation}
          className={btnCls}>
          {labels?.useMine || "Use my current location"}
        </button>
        <button type="button" data-testid="pin-drop-at-centre" onClick={() => window.__pickerPlaceAtCentre?.()}
          className={btnCls}>
          {labels?.dropPin || "Drop pin at map centre"}
        </button>
      </div>
    </div>
  );
}
