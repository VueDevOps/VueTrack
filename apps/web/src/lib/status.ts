export type StatusTone =
  | "early"
  | "muted"
  | "transit"
  | "delivery"
  | "pickup"
  | "done"
  | "problem"
  | "unknown";

/** Higher = further along in the journey. Picked-up stays at the bottom. */
const STATUS_RANK: Record<string, number> = {
  REGISTERED: 10,
  WAITING_FOR_PACKAGE: 10,
  ANNOUNCED: 10,
  RECEIVED: 20,
  PICKED_UP: 1,
  COLLECTED: 1,
  HANDED_OVER: 25,
  IN_TRANSIT: 40,
  IN_TRANSPORT: 40,
  SORTED: 45,
  ARRIVED_TERMINAL: 50,
  AT_TERMINAL: 50,
  OUT_FOR_DELIVERY: 70,
  ON_VEHICLE: 70,
  AT_PICKUP_POINT: 80,
  READY_FOR_PICKUP: 80,
  AWAITING_PICKUP: 80,
  DELIVERED: 100,
  RETURNING: 15,
  RETURNED: 5,
  PROBLEM: 0,
  EXCEPTION: 0,
  FAILED: 0,
  UNKNOWN: 0,
};

const STATUS_TONE: Record<string, StatusTone> = {
  REGISTERED: "early",
  WAITING_FOR_PACKAGE: "early",
  ANNOUNCED: "early",
  RECEIVED: "early",
  PICKED_UP: "muted",
  COLLECTED: "muted",
  HANDED_OVER: "early",
  IN_TRANSIT: "transit",
  IN_TRANSPORT: "transit",
  SORTED: "transit",
  ARRIVED_TERMINAL: "transit",
  AT_TERMINAL: "transit",
  OUT_FOR_DELIVERY: "delivery",
  ON_VEHICLE: "delivery",
  AT_PICKUP_POINT: "pickup",
  READY_FOR_PICKUP: "pickup",
  AWAITING_PICKUP: "pickup",
  DELIVERED: "done",
  RETURNING: "problem",
  RETURNED: "problem",
  PROBLEM: "problem",
  EXCEPTION: "problem",
  FAILED: "problem",
};

export function normalizeStatus(status: string | null | undefined): string {
  return (status ?? "UNKNOWN").trim().toUpperCase().replace(/\s+/g, "_");
}

export function statusRank(status: string | null | undefined): number {
  const key = normalizeStatus(status);
  if (key in STATUS_RANK) return STATUS_RANK[key];
  if (key.includes("DELIVER") && !key.includes("OUT_FOR")) return 100;
  if (key.includes("PICKUP") || key.includes("PICK_UP") || key.includes("READY_FOR"))
    return 80;
  if (key.includes("OUT_FOR") || key.includes("DELIVERY")) return 70;
  if (key.includes("TRANSIT") || key.includes("TRANSPORT")) return 40;
  if (key.includes("PICKED") || key.includes("COLLECT")) return 1;
  if (key.includes("RECEIVED") || key.includes("REGISTER")) return 20;
  if (key.includes("RETURN") || key.includes("PROBLEM") || key.includes("FAIL"))
    return 5;
  return 30;
}

export function statusTone(status: string | null | undefined): StatusTone {
  const key = normalizeStatus(status);
  if (key in STATUS_TONE) return STATUS_TONE[key];
  if (key.includes("DELIVER") && !key.includes("OUT_FOR")) return "done";
  if (key.includes("PICKUP") || key.includes("PICK_UP") || key.includes("READY_FOR"))
    return "pickup";
  if (key.includes("OUT_FOR")) return "delivery";
  if (key.includes("TRANSIT") || key.includes("TRANSPORT")) return "transit";
  if (key.includes("PICKED") || key.includes("COLLECT")) return "muted";
  if (key.includes("RECEIVED") || key.includes("REGISTER")) return "early";
  if (key.includes("RETURN") || key.includes("PROBLEM") || key.includes("FAIL"))
    return "problem";
  return "unknown";
}

export function statusLabel(status: string | null | undefined): string {
  const key = normalizeStatus(status);
  return key
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function sortEventsFurthestFirst<
  T extends { status: string | null; createdAt: string },
>(events: T[]): T[] {
  return [...events].sort((a, b) => {
    const rankDiff = statusRank(b.status) - statusRank(a.status);
    if (rankDiff !== 0) return rankDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function sortParcelsFurthestFirst<
  T extends { lastStatus: string | null; createdAt?: string | Date },
>(parcels: T[]): T[] {
  return [...parcels].sort((a, b) => {
    const rankDiff = statusRank(b.lastStatus) - statusRank(a.lastStatus);
    if (rankDiff !== 0) return rankDiff;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });
}
