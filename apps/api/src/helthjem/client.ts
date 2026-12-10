import { TRACKING_API_URL, TRACKING_ORIGIN, TRACKING_QUERY, TRACKING_REFERER } from "./constants.js";
import type { HelthjemParcelRaw } from "./types.js";

export class HelthjemApiError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = "HelthjemApiError";
  }
}

interface GraphQLResponse {
  data?: {
    getParcelTrackingDetails?: HelthjemParcelRaw | null;
  };
  errors?: Array<{ message?: string }>;
}

/**
 * Fetch parcel tracking from Helthjem's public keyless GraphQL endpoint.
 * Returns null when the reference is unknown or not yet scanned.
 */
export async function fetchParcelTracking(
  trackingNumber: string,
): Promise<HelthjemParcelRaw | null> {
  const response = await fetch(TRACKING_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: TRACKING_ORIGIN,
      Referer: TRACKING_REFERER,
    },
    body: JSON.stringify({
      query: TRACKING_QUERY,
      variables: { ref: trackingNumber },
    }),
  });

  if (!response.ok) {
    throw new HelthjemApiError(
      `Upstream HTTP ${response.status}`,
      response.status,
    );
  }

  let body: GraphQLResponse;
  try {
    body = (await response.json()) as GraphQLResponse;
  } catch {
    throw new HelthjemApiError("Upstream returned unparseable JSON");
  }

  if (body.errors?.length) {
    const detail = body.errors.map((e) => e.message ?? "unknown").join("; ");
    throw new HelthjemApiError(`GraphQL error: ${detail}`);
  }

  if (!body.data || typeof body.data !== "object") {
    throw new HelthjemApiError("Upstream response missing data object");
  }

  const parcel = body.data.getParcelTrackingDetails;
  if (parcel == null) {
    return null;
  }

  return parcel;
}
