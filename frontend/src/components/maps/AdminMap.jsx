import { useEffect, useRef } from "react";
import L from "leaflet";
import { HeatLayer } from "leaflet.heat";
import { corridors, heatPoints, isOpenTicket } from "@/lib/mapAnalytics";
import { PRIORITY, STATUS_LABELS, CATEGORY_LABELS } from "@/lib/civic";
import { safetyReasonKey } from "@/lib/priorityText";
import en from "@/locales/en";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const popupHtml = (t) => {
  const p = PRIORITY[t.priority.level] || PRIORITY.UNRANKED;
  return `
  <div data-testid="map-popup-${esc(t.id)}">
    <div class="font-mono text-xs font-bold text-slate-500" data-testid="popup-id">${esc(t.id)}</div>
    <div class="mt-0.5 text-base font-bold text-slate-900" data-testid="popup-category">${esc(CATEGORY_LABELS[t.primaryCategory] || t.primaryCategory)}</div>
    <div class="mt-0.5 text-xs text-slate-600">${esc(t.placeName)}</div>
    <div class="mt-2 flex flex-wrap gap-1.5">
      <span class="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800" data-testid="popup-status">${esc(STATUS_LABELS[t.status] || t.status)}</span>
      <span class="rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${p.cls}" data-testid="popup-priority">${t.priority.safetyRule ? esc(`${en["pri.critical"]}: ${en[safetyReasonKey(t.priority)]}`) : `${esc(p.label)}${t.priority.total != null ? ` ${t.priority.total}/100` : ""}`}</span>
      <span class="rounded-full border border-blue-300 bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-900" data-testid="popup-report-count">${esc(t.reportCount)} ${t.reportCount === 1 ? "report" : "reports"}</span>
    </div>
    <div class="mt-2 border-l-4 border-violet-600 bg-violet-50 p-2 text-xs leading-snug text-slate-800" data-testid="popup-ai-why">
      ${t.mock ? `<span class="mb-1 inline-block rounded-full border border-violet-400 bg-violet-900 px-2 py-0.5 text-[11px] font-semibold text-violet-100" data-testid="popup-mock-ai-badge">MOCK AI</span>` : ""}${t.seeded ? `<span class="mb-1 inline-block rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700" data-testid="popup-seeded-badge">Seeded demo values</span>` : ""}
      <div>${esc(t.aiWhy)}</div>
      ${t.priority.safetyRule ? `<div class="mt-1 font-semibold text-red-700">${esc(en["pri.markedBecause"].replace("{reason}", t.priority.reason))}</div>` : ""}
    </div>
  </div>`;
};

export default function AdminMap({ tickets, mode = "markers" }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    const map = L.map(el.current, { zoomControl: true }).setView([19.2402, 73.15], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => map.remove();
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (mode === "heatmap") {
      new HeatLayer(heatPoints(tickets), { radius: 30, blur: 22, max: 1, minOpacity: 0.35, gradient: { 0.2: "#16a34a", 0.5: "#eab308", 1: "#dc2626" } }).addTo(layer);
    }
    if (mode === "corridors") {
      corridors(tickets).forEach((z) => {
        L.circle([z.lat, z.lng], { radius: z.radius, color: "#dc2626", weight: 2, fillColor: "#dc2626", fillOpacity: 0.18 })
          .bindTooltip(`<b>${z.advice}</b><br/>${z.count} open tickets within 250 m`, { permanent: true, direction: "center", className: "sn-corridor-tip" }).addTo(layer);
      });
    }
    (mode === "markers" ? tickets : mode === "corridors" ? tickets.filter(isOpenTicket) : []).forEach((t) => {
      const color = (PRIORITY[t.priority.level] || PRIORITY.UNRANKED).color;
      const icon = L.divIcon({
        className: "",
        html: `<div class="sn-pin" data-testid="map-marker-${t.id}" data-priority="${t.priority.level}" style="width:26px;height:26px;background:${color}"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -14],
      });
      L.marker([t.lat, t.lng], { icon, title: t.id }).bindPopup(popupHtml(t), { className: "sn-popup", maxWidth: 300 }).addTo(layer);
    });
    if (tickets.length) map.fitBounds(L.latLngBounds(tickets.map((t) => [t.lat, t.lng])).pad(0.2), { maxZoom: 17 });
  }, [tickets, mode]);

  return <div ref={el} data-testid="admin-map" className="h-[68vh] min-h-[420px] w-full rounded-xl border-2 border-slate-300" />;
}
