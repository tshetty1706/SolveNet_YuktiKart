const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
export const distM = (a, b) => {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const isOpenTicket = (t) => !(t.status.startsWith("VERIFIED") || t.status === "CLOSED_INVALID" || t.status === "MERGED") && !t.possibleDuplicateOf;

export const heatPoints = (tickets) => tickets.filter(isOpenTicket).map((t) => [t.lat, t.lng, (t.priority.total || 0) / 100]);

export const CORRIDOR_ADVICE = { ROAD_DAMAGE: "Resurfacing recommended", DRAINAGE: "Drainage overhaul recommended" };
export const CORRIDOR_RADIUS_M = 250;
export const CORRIDOR_MIN = 3;

export function corridors(tickets) {
  const out = [];
  for (const cat of Object.keys(CORRIDOR_ADVICE)) {
    const pts = tickets.filter((t) => isOpenTicket(t) && t.primaryCategory === cat);
    const seen = new Set();
    pts.forEach((p, i) => {
      if (seen.has(i)) return;
      const comp = [i];
      seen.add(i);
      for (let k = 0; k < comp.length; k++) {
        pts.forEach((q, j) => { if (!seen.has(j) && distM(pts[comp[k]], q) <= CORRIDOR_RADIUS_M) { seen.add(j); comp.push(j); } });
      }
      if (comp.length < CORRIDOR_MIN) return;
      const members = comp.map((j) => pts[j]);
      const c = { lat: members.reduce((s, m) => s + m.lat, 0) / members.length, lng: members.reduce((s, m) => s + m.lng, 0) / members.length };
      out.push({ category: cat, advice: CORRIDOR_ADVICE[cat], count: members.length, ...c, radius: Math.max(...members.map((m) => distM(c, m))) + 40, ids: members.map((m) => m.id) });
    });
  }
  return out;
}
