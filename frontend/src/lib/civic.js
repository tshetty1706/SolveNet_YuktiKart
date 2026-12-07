export const PRIORITY = {
  P1: { label: "Critical Priority", color: "#DC2626", cls: "bg-red-100 text-red-800 border-red-500" },
  P2: { label: "High Priority", color: "#EA580C", cls: "bg-orange-100 text-orange-900 border-orange-500" },
  P3: { label: "Moderate Priority", color: "#CA8A04", cls: "bg-yellow-100 text-yellow-900 border-yellow-500" },
  P4: { label: "Routine Priority", color: "#16A34A", cls: "bg-emerald-100 text-emerald-900 border-emerald-500" },
  UNRANKED: { label: "Not yet ranked", color: "#64748B", cls: "bg-slate-100 text-slate-700 border-slate-400" },
};

export const CITIZEN_STATUS_LABELS = { NEW: "Waiting for neighbours to confirm" };

export const STATUS_LABELS = {
  NEW: "New",
  NEEDS_EVIDENCE: "We need a little more information",
  CONFIRMED: "Confirmed – awaiting assignment",
  IN_PROGRESS: "In progress",
  PENDING_CLOSURE_APPROVAL: "Pending closure approval",
  PENDING_VERIFICATION: "Pending verification",
  VERIFIED_CLOSED: "Fixed – verified closed",
  VERIFIED_BY_REPORTER: "Fixed – verified by reporter",
  VERIFIED_BY_NEIGHBOURS: "Fixed – verified by neighbours",
  VERIFIED_BY_ADMIN: "Fixed – verified by admin",
  DISPUTED: "Disputed",
  REJECTED: "Closure rejected",
  INCONCLUSIVE: "Inconclusive",
  CLOSED_INVALID: "Closed – invalid",
  MERGED: "Merged into another ticket",
  OUTSIDE_JURISDICTION: "Outside jurisdiction – manual selection",
};

export const statusClass = (s) => {
  if (["IN_PROGRESS"].includes(s)) return "bg-blue-100 text-blue-900 border-blue-300";
  if (["PENDING_CLOSURE_APPROVAL", "PENDING_VERIFICATION"].includes(s)) return "bg-purple-100 text-purple-900 border-purple-300";
  if (["DISPUTED", "REJECTED", "INCONCLUSIVE"].includes(s)) return "bg-rose-100 text-rose-900 border-rose-300";
  if (s.startsWith("VERIFIED")) return "bg-emerald-100 text-emerald-900 border-emerald-300";
  if (s === "CLOSED_INVALID") return "bg-slate-200 text-slate-700 border-slate-400";
  return "bg-slate-100 text-slate-800 border-slate-300";
};

export const CATEGORY_LABELS = {
  ROAD_DAMAGE: "Road damage",
  SOLID_WASTE: "Solid waste",
  DRAINAGE: "Drainage / waterlogging",
  WATER_LEAKAGE: "Water leakage",
  OTHER: "Other",
};

export const TAB_DEFS = [
  { key: "new", label: "New / Unassigned", statuses: ["NEW", "NEEDS_EVIDENCE", "CONFIRMED", "OUTSIDE_JURISDICTION"], blurb: "Fresh tickets waiting for an admin to confirm and assign a worker." },
  { key: "in-progress", label: "In Progress", statuses: ["IN_PROGRESS"], blurb: "Tickets a worker is currently fixing." },
  { key: "pending-closure", label: "Pending Closure Approval", statuses: ["PENDING_CLOSURE_APPROVAL", "PENDING_VERIFICATION"], blurb: "Workers' closure photos waiting for admin approval, and approved closures in their community verification window." },
  { key: "escalated", label: "Needs a decision", statuses: ["DISPUTED", "REJECTED", "INCONCLUSIVE"], blurb: "Closures the community disputed or could not settle." },
  { key: "review", label: "Review", statuses: [], blurb: "Tickets flagged by neighbour votes or by a text/image conflict." },
  { key: "all", label: "All Tickets", statuses: [], blurb: "Every ticket in your area, including closed, verified, invalid and merged ones. Newest first." },
];

export const DEPARTMENTS = ["Roads & Traffic", "Water Supply (Hydraulic)", "Drainage & Stormwater", "Solid Waste & Sanitation", "General Maintenance", "External agency"];

export const inTab = (tab, t) => {
  if (tab.key === "review") return t.flaggedForReview || t.evidenceStatus === "REVIEW_REQUIRED";
  if (tab.key === "all") return true;
  if (tab.key === "new") return tab.statuses.includes(t.status) && !t.assignedWorkerId;
  if (tab.key === "in-progress") return t.status === "IN_PROGRESS" || (!!t.assignedWorkerId && ["NEW", "NEEDS_EVIDENCE", "CONFIRMED", "OUTSIDE_JURISDICTION"].includes(t.status));
  return tab.statuses.includes(t.status);
};

export const FRIENDLY_STATUS = {
  NEW: "Waiting for neighbours to confirm",
  NEEDS_EVIDENCE: "We need a little more information",
  CONFIRMED: "Confirmed by an officer",
  IN_PROGRESS: "Being fixed",
  PENDING_CLOSURE_APPROVAL: "Fix submitted, being checked",
  PENDING_VERIFICATION: "Waiting for neighbours to verify",
  VERIFIED_CLOSED: "Fixed",
  VERIFIED_BY_REPORTER: "Fixed, confirmed by the reporter",
  VERIFIED_BY_NEIGHBOURS: "Fixed, confirmed by neighbours",
  VERIFIED_BY_ADMIN: "Fixed, confirmed by an officer",
  DISPUTED: "Fix disputed",
  REJECTED: "Fix was not accepted",
  INCONCLUSIVE: "Could not be settled",
  CLOSED_INVALID: "Closed, not a valid report",
  MERGED: "Merged with a similar report",
  OUTSIDE_JURISDICTION: "Outside our wards, waiting for manual selection",
};

export const FLAG_TEXT = {
  LOW_QUALITY: "Photo is blurry",
  POSSIBLE_REUSED_IMAGE: "Photo looks like an earlier report",
  LOW_LOCATION_CONFIDENCE: "GPS signal was weak",
  REVIEW_REQUIRED: "Needs a second look",
};

export const flagText = (f) => FLAG_TEXT[f] || f.toLowerCase().replace(/_/g, " ");

export const TIMELINE = ["Reported", "Confirmed", "In progress", "Fixed"];

export const timelineIndex = (s) => {
  if (s.startsWith("VERIFIED")) return 3;
  if (["IN_PROGRESS", "PENDING_CLOSURE_APPROVAL", "PENDING_VERIFICATION", "DISPUTED", "REJECTED", "INCONCLUSIVE"].includes(s)) return 2;
  if (s === "CONFIRMED") return 1;
  return 0;
};

export const VOTE_ANSWERS = {
  confirm: "You confirmed this issue",
  fake: "You said not present",
  cannot_verify: "You said you cannot verify",
  fixed: "You said it is fixed",
  not_fixed: "You said it is still not fixed",
};

export const SOURCE_NAMES = { gps: "GPS", pin: "Map pin", simulated: "Simulated", seeded: "Demo data" };
