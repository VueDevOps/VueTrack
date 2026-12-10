import { useState } from "react";
import { authClient } from "../lib/auth-client";
import { getSessionUser } from "../lib/session";
import { disableBrowserPush, enableBrowserPush } from "../lib/push";

export function Settings() {
  const { data: session } = authClient.useSession();
  const user = getSessionUser(session);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function enable() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await enableBrowserPush();
      setMessage("Browser notifications enabled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enable push");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await disableBrowserPush();
      setMessage("Browser push subscription removed locally.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disable push");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" style={{ maxWidth: 560 }}>
      <h1>Settings</h1>
      <p className="muted">Signed in as {user?.email ?? "…"}</p>

      <h2 style={{ marginTop: "1.5rem" }}>Browser notifications</h2>
      <p className="muted">
        Get alerts when a tracked parcel changes. In Vivaldi: allow site notifications,
        and enable Vivaldi under Windows Settings → System → Notifications.
      </p>
      <div className="cta-row">
        <button className="btn" type="button" disabled={busy} onClick={() => void enable()}>
          Enable browser push
        </button>
        <button
          className="btn btn-secondary"
          type="button"
          disabled={busy}
          onClick={() => void disable()}
        >
          Disable
        </button>
      </div>
      {message ? <p>{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </section>
  );
}
