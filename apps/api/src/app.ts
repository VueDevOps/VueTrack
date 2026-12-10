import { Hono } from "hono";
import { cors } from "hono/cors";
import { auth } from "./auth/index.js";
import { env } from "./env.js";
import devices from "./routes/devices.js";
import lab from "./routes/lab.js";
import me from "./routes/me.js";
import mobileAuth from "./routes/mobileAuth.js";
import notifications from "./routes/notifications.js";
import parcels from "./routes/parcels.js";
import track from "./routes/track.js";

const app = new Hono();

app.use(
  "*",
  cors({
    origin: env.webOrigin,
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);

app.all("/api/auth/*", (c) => auth.handler(c.req.raw));

app.get("/health", (c) => c.json({ ok: true }));

app.get("/v1/push/vapid-public-key", (c) => {
  if (!env.vapidPublicKey) {
    return c.json(
      { error: "not_configured", message: "VAPID keys not configured" },
      503,
    );
  }
  return c.json({ publicKey: env.vapidPublicKey });
});

app.route("/v1/track", track);
app.route("/v1/me", me);
app.route("/v1/auth/mobile", mobileAuth);
app.route("/v1/parcels", parcels);
app.route("/v1/notifications", notifications);
app.route("/v1/devices", devices);
app.route("/v1/lab", lab);

app.notFound((c) =>
  c.json({ error: "not_found", message: "Route not found" }, 404),
);

export default app;
