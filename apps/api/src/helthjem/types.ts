/** Raw parcel object returned by Helthjem's getParcelTrackingDetails. */
export interface HelthjemParcelRaw {
  trackingNumber: string;
  status: string;
  estimatedDelivery: {
    date: string | null;
  } | null;
  servicePoint: {
    name: string | null;
    address: string | null;
  } | null;
  deliveryPoint: {
    type: string | null;
  } | null;
  events: HelthjemEventRaw[];
}

export interface HelthjemEventRaw {
  createdAt: string;
  status: string | null;
  location: string | null;
  message: {
    description: string | null;
  } | null;
}

/** Normalized tracking response for API consumers. */
export interface TrackingResponse {
  trackingNumber: string;
  status: string;
  estimatedDelivery: string | null;
  servicePoint: {
    name: string | null;
    address: string | null;
  } | null;
  deliveryPoint: {
    type: string | null;
  } | null;
  events: TrackingEvent[];
  url: string;
}

export interface TrackingEvent {
  createdAt: string;
  status: string | null;
  location: string | null;
  description: string | null;
}
