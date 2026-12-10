import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import { api, type Parcel } from "../lib/api";
import { formatLastUpdate } from "../lib/dates";
import { sortParcelsFurthestFirst } from "../lib/status";

export function Dashboard() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const orderedParcels = useMemo(
    () => sortParcelsFurthestFirst(parcels),
    [parcels],
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listParcels();
      setParcels(data.parcels);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load parcels");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.addParcel(trackingNumber.trim(), label.trim() || undefined);
      setTrackingNumber("");
      setLabel("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add parcel");
    } finally {
      setSaving(false);
    }
  }

  async function onRemove(id: string) {
    setError(null);
    setRemovingId(id);
    try {
      await api.deleteParcel(id);
      setParcels((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove parcel");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h1>Parcels</h1>
        <form className="form-inline" onSubmit={onAdd}>
          <input
            required
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="Tracking number"
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (optional)"
          />
          <button className="btn" type="submit" disabled={saving}>
            {saving ? "Adding…" : "Track"}
          </button>
        </form>
        {error ? <p className="error">{error}</p> : null}
      </section>

      <section className="panel">
        {loading ? (
          <p className="muted">Loading…</p>
        ) : orderedParcels.length === 0 ? (
          <p className="muted">No parcels yet. Add a Helthjem tracking number above.</p>
        ) : (
          <div className="parcel-list">
            {orderedParcels.map((parcel) => {
              const updated = formatLastUpdate(
                parcel.lastEventAt ?? parcel.updatedAt,
              );
              return (
              <div key={parcel.id} className="parcel-item">
                <Link to={`/parcels/${parcel.id}`} className="parcel-item-main">
                  <strong>{parcel.label || parcel.trackingNumber}</strong>
                  <span className="muted parcel-item-id">
                    {parcel.trackingNumber}
                  </span>
                  <StatusPill status={parcel.lastStatus} />
                  {updated ? (
                    <span className="muted parcel-item-updated">{updated}</span>
                  ) : null}
                </Link>
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={`Remove ${parcel.label || parcel.trackingNumber}`}
                  title="Remove"
                  disabled={removingId === parcel.id}
                  onClick={() => void onRemove(parcel.id)}
                >
                  {removingId === parcel.id ? (
                    <span className="icon-btn-label">…</span>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      aria-hidden="true"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 7h16" />
                      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      <path d="M7 7l1 13h8l1-13" />
                      <path d="M10 11v6" />
                      <path d="M14 11v6" />
                    </svg>
                  )}
                </button>
              </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
