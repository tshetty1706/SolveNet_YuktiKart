import { useEffect, useState } from "react";

export const useGps = (enabled, tick) => {
  const [gps, setGps] = useState({ status: "locating" });
  useEffect(() => {
    if (!enabled) return;
    setGps({ status: "locating" });
    if (!navigator.geolocation) return setGps({ status: "unavailable" });
    navigator.geolocation.getCurrentPosition(
      (p) => setGps({ status: "ok", lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => setGps({ status: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, [enabled, tick]);
  return gps;
};
