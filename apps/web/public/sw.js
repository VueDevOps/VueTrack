/* Web Push service worker for VueTrack */
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {
    title: "VueTrack",
    body: "Parcel update",
    url: "/notifications",
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch {
    try {
      const text = event.data?.text();
      if (text) data.body = text;
    } catch {
      // ignore
    }
  }

  const targetUrl =
    data.url ||
    (data.parcelId ? `/parcels/${data.parcelId}` : "/notifications");

  event.waitUntil(
    self.registration.showNotification(data.title || "VueTrack", {
      body: data.body || "Parcel update",
      data: { url: targetUrl },
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: `vuetrack-${Date.now()}`,
      requireInteraction: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/notifications";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          if ("navigate" in client) {
            client.navigate(url);
          }
          return client.focus();
        }
      }
      return clients.openWindow(url);
    }),
  );
});
