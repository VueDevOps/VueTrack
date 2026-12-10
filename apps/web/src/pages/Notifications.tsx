import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type AppNotification } from "../lib/api";
import { formatDateTime } from "../lib/dates";

type Props = {
  onChanged?: () => void;
};

export function Notifications({ onChanged }: Props) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const data = await api.listNotifications();
      setItems(data.notifications);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function markAll() {
    await api.markAllRead();
    await load();
  }

  async function markOne(id: string) {
    await api.markRead(id);
    await load();
  }

  return (
    <section className="panel">
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem" }}>
        <h1>Alerts</h1>
        <button type="button" className="btn btn-secondary" onClick={() => void markAll()}>
          Mark all read
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {items.length === 0 ? (
        <p className="muted">No alerts yet. Status changes will show up here.</p>
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className={`notification-item${item.readAt ? "" : " unread"}`}
          >
            <strong>{item.title}</strong>
            <div>{item.body}</div>
            <div className="muted" style={{ fontSize: "0.85rem" }}>
              {formatDateTime(item.createdAt) || String(item.createdAt)}
            </div>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              {item.parcelId ? (
                <Link to={`/parcels/${item.parcelId}`}>Open parcel</Link>
              ) : null}
              {!item.readAt ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void markOne(item.id)}
                >
                  Mark read
                </button>
              ) : null}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
