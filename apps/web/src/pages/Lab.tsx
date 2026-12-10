import { useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import {
  enableBrowserPush,
  showLocalTestNotification,
} from "../lib/push";

type LabStatus = {
  smtpConfigured: boolean;
  vapidConfigured: boolean;
  pollIntervalMs: number;
  emailFrom: string;
  webOrigin: string;
  betterAuthUrl: string;
};

type LogEntry = {
  at: string;
  ok: boolean;
  label: string;
  detail: string;
};

export function Lab() {
  const [status, setStatus] = useState<LabStatus | null>(null);
  const [trackingNumber, setTrackingNumber] = useState("370724763655203321");
  const [emailTo, setEmailTo] = useState("");
  const [notifyTitle, setNotifyTitle] = useState("Test alert");
  const [notifyBody, setNotifyBody] = useState("Lab push + in-app test");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  function pushLog(label: string, ok: boolean, detail: unknown) {
    setLogs((prev) => [
      {
        at: new Date().toLocaleTimeString(),
        ok,
        label,
        detail:
          typeof detail === "string" ? detail : JSON.stringify(detail, null, 2),
      },
      ...prev,
    ].slice(0, 20));
  }

  async function refreshStatus() {
    try {
      const data = await api.labStatus();
      setStatus(data);
      pushLog("Status", true, data);
    } catch (err) {
      pushLog("Status", false, err instanceof Error ? err.message : err);
    }
  }

  useEffect(() => {
    void refreshStatus();
  }, []);

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(label);
    try {
      const result = await fn();
      pushLog(label, true, result);
    } catch (err) {
      pushLog(label, false, err instanceof Error ? err.message : err);
    } finally {
      setBusy(null);
    }
  }

  async function onTrack(e: FormEvent) {
    e.preventDefault();
    await run("Track lookup", () => api.labTrack(trackingNumber.trim()));
  }

  async function onEmail(e: FormEvent) {
    e.preventDefault();
    await run("SMTP email", () =>
      api.labEmail({
        to: emailTo.trim() || undefined,
        subject: "VueTrack lab test",
        message: `Lab email sent at ${new Date().toISOString()}`,
      }),
    );
  }

  return (
    <div className="stack">
      <section className="panel">
        <h1>Lab</h1>
        <p className="muted">
          Dev tools for Helthjem tracking, SMTP, poller, in-app alerts, and browser
          push.
        </p>
        {status ? (
          <div className="parcel-list" style={{ marginTop: "1rem" }}>
            <div className="parcel-item">
              <div>
                <strong>SMTP</strong>
                <div className="muted">{status.smtpConfigured ? "ready" : "missing"}</div>
              </div>
              <span className="status-pill">{status.emailFrom}</span>
            </div>
            <div className="parcel-item">
              <div>
                <strong>VAPID / push</strong>
                <div className="muted">{status.vapidConfigured ? "ready" : "missing"}</div>
              </div>
              <span className="status-pill">
                poll {Math.round(status.pollIntervalMs / 1000)}s
              </span>
            </div>
          </div>
        ) : (
          <p className="muted">Loading status…</p>
        )}
        <div className="cta-row">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy !== null}
            onClick={() => void refreshStatus()}
          >
            Refresh status
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Track lookup</h2>
        <form className="form-inline" onSubmit={(e) => void onTrack(e)}>
          <input
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="Tracking number"
            required
          />
          <button className="btn" type="submit" disabled={busy !== null}>
            {busy === "Track lookup" ? "Looking up…" : "Fetch Helthjem"}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Poller</h2>
        <p className="muted">Force one poll cycle now (ignores quiet hours).</p>
        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() => void run("Force poll", () => api.labPoll())}
        >
          {busy === "Force poll" ? "Polling…" : "Run poll once"}
        </button>
      </section>

      <section className="panel">
        <h2>In-app + push alert</h2>
        <p className="muted">
          Keep this tab open — alerts are delivered live in-page (and as an OS toast if
          permission is granted). Chrome background Web Push needs Google FCM; this
          network currently times out reaching FCM, so background push may fail while
          the live channel still works.
        </p>
        <div className="stack">
          <div className="form-row">
            <label htmlFor="notify-title">Title</label>
            <input
              id="notify-title"
              value={notifyTitle}
              onChange={(e) => setNotifyTitle(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label htmlFor="notify-body">Body</label>
            <input
              id="notify-body"
              value={notifyBody}
              onChange={(e) => setNotifyBody(e.target.value)}
            />
          </div>
          <div className="cta-row">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void run("Local OS notification", () =>
                  showLocalTestNotification(),
                )
              }
            >
              0. Local OS test
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              onClick={() =>
                void run("Enable browser push", async () => {
                  await enableBrowserPush();
                  return api.listDevices();
                })
              }
            >
              1. Enable browser push
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy !== null}
              onClick={() =>
                void run("List devices", () => api.listDevices())
              }
            >
              Check devices
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              onClick={() =>
                void run("Create alert + push", () =>
                  api.labNotify({
                    title: notifyTitle,
                    message: notifyBody,
                    push: true,
                  }),
                )
              }
            >
              2. Send alert + push
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>SMTP email</h2>
        <form className="form-inline" onSubmit={(e) => void onEmail(e)}>
          <input
            type="email"
            value={emailTo}
            onChange={(e) => setEmailTo(e.target.value)}
            placeholder="To (defaults to your account email)"
          />
          <button className="btn" type="submit" disabled={busy !== null}>
            {busy === "SMTP email" ? "Sending…" : "Send test email"}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Results</h2>
        {logs.length === 0 ? (
          <p className="muted">Run a test to see output here.</p>
        ) : (
          <div className="stack">
            {logs.map((log, index) => (
              <div key={`${log.at}-${index}`} className="notification-item">
                <strong>
                  {log.ok ? "OK" : "FAIL"} · {log.label}{" "}
                  <span className="muted">{log.at}</span>
                </strong>
                <pre
                  style={{
                    margin: 0,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                    fontSize: "0.85rem",
                  }}
                >
                  {log.detail}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
