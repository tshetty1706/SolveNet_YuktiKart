import { useEffect, useRef } from "react";
import L from "leaflet";

const pinIcon = L.divIcon({
  className: "",
  html: '<div class="sn-pin" style="width:28px;height:28px;background:#1D4ED8"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export default function HomePinPicker({ value, onChange, center = [19.2402, 73.15] }) {
  const el = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  const place = (lat, lng) => {
    if (marker.current) marker.current.setLatLng([lat, lng]);
    else marker.current = L.marker([lat, lng], { icon: pinIcon, draggable: true }).addTo(map.current).on("dragend", (e) => {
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

  return (
    <div>
      <div ref={el} data-testid="home-pin-map" className="h-64 w-full rounded-lg border-2 border-slate-300" />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" data-testid="pin-use-my-location" onClick={useMyLocation}
          className="h-12 rounded-lg border-2 border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
          Use my current location
        </button>
        <button type="button" data-testid="pin-drop-at-centre" onClick={() => window.__pickerPlaceAtCentre?.()}
          className="h-12 rounded-lg border-2 border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
          Drop pin at map centre
        </button>
      </div>
    </div>
  );
}
