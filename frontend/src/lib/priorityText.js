const POI = ["school", "hospital", "station", "market"];

export function safetyReasonKey(p) {
  if (!p?.safetyRule) return null;
  if (p.safetyRule === "c") return "pri.reason.emergency";
  const m = /of a (\w+)$/.exec(p.reason || "");
  return POI.includes(m?.[1]) ? `pri.reason.${m[1]}` : "pri.reason.place";
}
