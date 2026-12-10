import { api, urlBase64ToUint8Array } from "./api";

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Service workers are not supported in this browser");
  }
  const registration = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
  });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function showOsNotification(options: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}): Promise<void> {
  if (!("Notification" in window)) {
    throw new Error("Notifications are not supported");
  }
  if (Notification.permission !== "granted") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error(
        "Notification permission denied — allow VueTrack for this site in Vivaldi",
      );
    }
  }

  const tag = options.tag ?? `vuetrack-${Date.now()}`;
  const data = { url: options.url ?? "/notifications" };

  // Prefer the constructor first — more reliable in Vivaldi when the tab is open.
  try {
    const n = new Notification(options.title, {
      body: options.body,
      icon: "/icon-192.png",
      tag,
      requireInteraction: true,
      data,
    } as NotificationOptions);
    n.onclick = () => {
      window.focus();
      if (options.url) window.location.href = options.url;
      n.close();
    };
    return;
  } catch {
    // fall through to service worker
  }

  const registration = await ensureServiceWorker();
  await registration.showNotification(options.title, {
    body: options.body,
    icon: "/icon-192.png",
    tag,
    requireInteraction: true,
    data,
  } as NotificationOptions);
}

export async function showLocalTestNotification(): Promise<void> {
  await showOsNotification({
    title: "VueTrack local test",
    body: "If you see this, Vivaldi/Windows notifications work for this site.",
    tag: `vuetrack-local-${Date.now()}`,
  });
}

export async function enableBrowserPush(): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push notifications are not supported in this browser");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission denied — allow it for localhost");
  }

  const registration = await ensureServiceWorker();

  const existing = await registration.pushManager.getSubscription();
  if (existing) {
    await existing.unsubscribe();
  }

  const { publicKey } = await api.vapidPublicKey();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
  });

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Invalid push subscription");
  }

  await api.registerDevice({
    channel: "web_push",
    endpointOrToken: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  });
}

export async function disableBrowserPush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;

  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await subscription.unsubscribe();
  }
}
