export const IN_PROGRESS = ["CONFIRMED", "IN_PROGRESS", "PENDING_CLOSURE_APPROVAL", "PENDING_VERIFICATION"];
export const REVIEW = ["NEW", "NEEDS_EVIDENCE", "OUTSIDE_JURISDICTION", "DISPUTED", "REJECTED", "INCONCLUSIVE"];

export const GROUPS = {
  all: () => true,
  progress: (r) => IN_PROGRESS.includes(r.status),
  review: (r) => REVIEW.includes(r.status),
  resolved: (r) => (r.status || "").startsWith("VERIFIED"),
};
