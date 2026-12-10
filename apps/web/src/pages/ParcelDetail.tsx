import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import { api, type Parcel } from "../lib/api";
import { formatDate, formatDateTime, formatLastUpdate } from "../lib/dates";
import {
  sortEventsFurthestFirst,
  statusLabel,
  statusTone,
} from "../lib/status";

export function ParcelDetail() {
  const { id } = useParams();
  const [parcel, setParcel] = useState<Parcel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void api
      .getParcel(id)
      .then(setParcel)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load parcel"),
      );
  }, [id]);

  const events = useMemo(
    () => sortEventsFurthestFirst(parcel?.snapshot?.events ?? []),
    [parcel],
  );

  if (error) {
    return (
      <section className="panel">
        <p className="error">{error}</p>
        <Link to="/dashboard">Back</Link>
      </section>
    );
  }

  if (!parcel) {
    return (
      <section className="panel">
        <p className="muted">Loading…</p>
      </section>
    );
  }

  const snapshot = parcel.snapshot;
  const updated = formatLastUpdate(parcel.lastEventAt ?? parcel.updatedAt);

  return (
    <div className="stack">
      <section className="panel">
        <p className="muted">
          <Link to="/dashboard">← Parcels</Link>
        </p>
        <h1>{parcel.label || parcel.trackingNumber}</h1>
        <p className="muted">{parcel.trackingNumber}</p>
        <p>
          <StatusPill status={parcel.lastStatus} />
        </p>
        {updated ? <p className="muted">{updated}</p> : null}
        {snapshot?.servicePoint ? (
          <p>
            Pickup: {snapshot.servicePoint.name}
            {snapshot.servicePoint.address
              ? ` — ${snapshot.servicePoint.address}`
              : ""}
          </p>
        ) : null}
        {snapshot?.estimatedDelivery ? (
          <p className="muted">
            ETA: {formatDate(snapshot.estimatedDelivery) || snapshot.estimatedDelivery}
          </p>
        ) : null}
        {snapshot?.url ? (
          <p>
            <a href={snapshot.url} target="_blank" rel="noreferrer">
              Open on Helthjem
            </a>
          </p>
        ) : null}
      </section>

      <section className="panel">
        <h2>Timeline</h2>
        <p className="muted" style={{ marginTop: "-0.25rem" }}>
          Furthest along at the top · earliest / picked up at the bottom
        </p>
        {!events.length ? (
          <p className="muted">No events yet.</p>
        ) : (
          <ul className="timeline">
            {events.map((event, index) => {
              const tone = statusTone(event.status);
              return (
                <li
                  key={`${event.createdAt}-${index}`}
                  className={`timeline-item tone-${tone}`}
                >
                  <strong>{statusLabel(event.status)}</strong>
                  <div className="timeline-meta">
                    {formatDateTime(event.createdAt) || event.createdAt}
                  </div>
                  {event.location ? <div>{event.location}</div> : null}
                  {event.description ? (
                    <div className="muted">{event.description}</div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
