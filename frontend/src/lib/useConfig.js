import { useEffect, useState } from "react";
import { api } from "@/lib/api";

let cache = null;

export function useConfig() {
  const [cfg, setCfg] = useState(cache);
  useEffect(() => {
    if (cache) return;
    api.get("/config/public").then((r) => {
      cache = r.data.config;
      setCfg(cache);
    }).catch(() => {});
  }, []);
  return cfg;
}
