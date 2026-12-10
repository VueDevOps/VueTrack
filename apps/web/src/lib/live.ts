import { showOsNotification } from "./push";

type LiveNotification = {
  id: string;
  title: string;
  body: string;
  parcelId: string | null;
};

type Handlers = {
  onNotification?: (notification: LiveNotification) => void;
};

let source: EventSource | null = null;

export function startLiveNotifications(handlers: Handlers = {}): () => void {
  if (source) {
    source.close();
    source = null;
  }

  source = new EventSource("/v1/notifications/stream", {
    withCredentials: true,
  });

  source.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data) as {
        type?: string;
        notification?: LiveNotification;
      };
      if (payload.type !== "notification" || !payload.notification) return;
      handlers.onNotification?.(payload.notification);
      void showOsNotification({
        title: payload.notification.title,
        body: payload.notification.body,
        tag: `vuetrack-live-${payload.notification.id}`,
        url: payload.notification.parcelId
          ? `/parcels/${payload.notification.parcelId}`
          : "/notifications",
      });
    } catch (err) {
      console.warn("Bad live notification payload", err);
    }
  };

  source.onerror = () => {
    // Browser retries EventSource automatically.
  };

  return () => {
    source?.close();
    source = null;
  };
}
