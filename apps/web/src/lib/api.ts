export type TrackingSnapshot = {
  trackingNumber: string;
  status: string;
  estimatedDelivery: string | null;
  servicePoint: { name: string | null; address: string | null } | null;
  deliveryPoint: { type: string | null } | null;
  events: Array<{
    createdAt: string;
    status: string | null;
    location: string | null;
    description: string | null;
  }>;
  url: string;
};

export type Parcel = {
  id: string;
  trackingNumber: string;
  label: string | null;
  pickupCode?: string | null;
  lastStatus: string | null;
  lastEventAt: string | null;
  snapshot: TrackingSnapshot | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

export type AppNotification = {
  id: string;
  parcelId: string | null;
  title: string;
  body: string;
  readAt: string | Date | null;
  createdAt: string | Date;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.message === "string" ? data.message : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  me: () => request<{ user: { id: string; email: string; name: string } }>("/v1/me"),
  listParcels: () => request<{ parcels: Parcel[] }>("/v1/parcels"),
  getParcel: (id: string) => request<Parcel>(`/v1/parcels/${id}`),
  addParcel: (trackingNumber: string, label?: string) =>
    request<Parcel>("/v1/parcels", {
      method: "POST",
      body: JSON.stringify({ trackingNumber, label }),
    }),
  deleteParcel: (id: string) =>
    request<{ ok: boolean }>(`/v1/parcels/${id}`, { method: "DELETE" }),
  listNotifications: () =>
    request<{ unreadCount: number; notifications: AppNotification[] }>(
      "/v1/notifications",
    ),
  markRead: (id: string) =>
    request<{ ok: boolean }>(`/v1/notifications/${id}/read`, { method: "POST" }),
  markAllRead: () =>
    request<{ ok: boolean }>("/v1/notifications/read-all", { method: "POST" }),
  vapidPublicKey: () => request<{ publicKey: string }>("/v1/push/vapid-public-key"),
  registerDevice: (payload: {
    channel: "web_push" | "fcm";
    endpointOrToken: string;
    keys?: { p256dh: string; auth: string };
  }) =>
    request<{ id: string; channel: string }>("/v1/devices", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listDevices: () =>
    request<{ devices: Array<{ id: string; channel: string; createdAt: string }> }>(
      "/v1/devices",
    ),
  deleteDevice: (id: string) =>
    request<{ ok: boolean }>(`/v1/devices/${id}`, { method: "DELETE" }),
  labStatus: () =>
    request<{
      smtpConfigured: boolean;
      vapidConfigured: boolean;
      pollIntervalMs: number;
      emailFrom: string;
      webOrigin: string;
      betterAuthUrl: string;
    }>("/v1/lab/status"),
  labTrack: (trackingNumber: string) =>
    request<{ raw: unknown; normalized: TrackingSnapshot }>("/v1/lab/track", {
      method: "POST",
      body: JSON.stringify({ trackingNumber }),
    }),
  labPoll: () =>
    request<{ ok: boolean; checked: number; updated: number; skippedQuietHours: boolean }>(
      "/v1/lab/poll",
      { method: "POST" },
    ),
  labNotify: (payload: { title?: string; message?: string; push?: boolean }) =>
    request<{
      ok: boolean;
      notificationId: string;
      parcelId: string | null;
      hint?: string;
      push: {
        deviceCount: number;
        webPushCount: number;
        fcmCount: number;
        errors: string[];
      } | null;
    }>("/v1/lab/notify", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listDevicesDetailed: () =>
    request<{ devices: Array<{ id: string; channel: string; createdAt: string }> }>(
      "/v1/devices",
    ),
  labEmail: (payload: { to?: string; subject?: string; message?: string }) =>
    request<{ ok: boolean; to: string }>("/v1/lab/email", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}
