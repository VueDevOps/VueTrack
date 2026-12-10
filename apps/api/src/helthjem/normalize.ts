import { TRACKING_PAGE_URL } from "./constants.js";
import type { HelthjemParcelRaw, TrackingResponse } from "./types.js";

export function normalizeParcel(parcel: HelthjemParcelRaw): TrackingResponse {
  return {
    trackingNumber: parcel.trackingNumber,
    status: parcel.status,
    estimatedDelivery: parcel.estimatedDelivery?.date ?? null,
    servicePoint: parcel.servicePoint
      ? {
          name: parcel.servicePoint.name,
          address: parcel.servicePoint.address,
        }
      : null,
    deliveryPoint: parcel.deliveryPoint
      ? { type: parcel.deliveryPoint.type }
      : null,
    events: (parcel.events ?? []).map((event) => ({
      createdAt: event.createdAt,
      status: event.status,
      location: event.location,
      description: event.message?.description ?? null,
    })),
    url: TRACKING_PAGE_URL.replace(
      "{trackingNumber}",
      encodeURIComponent(parcel.trackingNumber),
    ),
  };
}
