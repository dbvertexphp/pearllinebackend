export const APPOINTMENT_STATUS = {
  PENDING: "1",
  RESCHEDULE: "2",
  ACCEPTED: "3",
  VISITED: "4",
  REVISITED: "5",
};

const CODE_TO_LABEL = {
  "0": "Pending",
  "1": "Pending",
  "2": "Reschedule",
  "3": "Accepted",
  "4": "Visited",
  "5": "Revisited",
  "6": "Visited",
};

const LABEL_TO_CODE = {
  pending: "1",
  reschedule: "2",
  rescheduled: "2",
  accepted: "3",
  confirmed: "3",
  visited: "4",
  completed: "4",
  revisited: "5",
  revisit: "5",
};

/**
 * Converts a status code ("1".."5") or label ("Pending", "Accepted", etc.)
 * into the canonical numeric status code ("1".."5").
 */
export function toStatusCode(status) {
  const raw = String(status ?? "")
    .trim()
    .toLowerCase();
  if (!raw || raw === "0") return APPOINTMENT_STATUS.PENDING;
  if (["1", "2", "3", "4", "5"].includes(raw)) return raw;
  if (LABEL_TO_CODE[raw]) return LABEL_TO_CODE[raw];
  return String(status).trim();
}

/**
 * Converts a stored status code ("1".."5") or legacy value into a UI label.
 */
export function toStatusLabel(status) {
  const raw = String(status ?? "").trim();
  if (!raw) return "Pending";
  if (CODE_TO_LABEL[raw]) return CODE_TO_LABEL[raw];
  const lower = raw.toLowerCase();
  if (lower === "pending") return "Pending";
  if (lower === "reschedule" || lower === "rescheduled") return "Reschedule";
  if (lower === "accepted" || lower === "confirmed") return "Accepted";
  if (lower === "visited" || lower === "completed") return "Visited";
  if (lower === "revisited" || lower === "revisit") return "Revisited";
  if (lower === "cancelled" || lower === "canceled" || lower === "rejected") {
    return "Cancelled";
  }
  return raw;
}
