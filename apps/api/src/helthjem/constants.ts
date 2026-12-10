export const TRACKING_API_URL = "https://services.helthjem.no/graphql";
export const TRACKING_ORIGIN = "https://helthjem.no";
export const TRACKING_REFERER = "https://helthjem.no/sporing/";
export const TRACKING_PAGE_URL =
  "https://helthjem.no/sporing/?trackingReference={trackingNumber}";

export const TRACKING_QUERY = `
query ParcelTracking($ref: String!) {
  getParcelTrackingDetails(parcelReference: $ref) {
    trackingNumber
    status
    estimatedDelivery {
      date
    }
    servicePoint {
      name
      address
    }
    deliveryPoint {
      type
    }
    events {
      createdAt
      status
      location
      message {
        description
      }
    }
  }
}
`;
