type RealtimePayload = {
  type: "notification";
  notification: {
    id: string;
    title: string;
    body: string;
    parcelId: string | null;
  };
};

type Client = {
  userId: string;
  send: (data: RealtimePayload) => void;
};

const clients = new Set<Client>();

export function subscribeRealtime(
  userId: string,
  send: (data: RealtimePayload) => void,
): () => void {
  const client: Client = { userId, send };
  clients.add(client);
  return () => {
    clients.delete(client);
  };
}

export function publishNotification(
  userId: string,
  notification: RealtimePayload["notification"],
): number {
  let delivered = 0;
  for (const client of clients) {
    if (client.userId !== userId) continue;
    try {
      client.send({ type: "notification", notification });
      delivered += 1;
    } catch (err) {
      console.error("Realtime publish failed", err);
    }
  }
  return delivered;
}
