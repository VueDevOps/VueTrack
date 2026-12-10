import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { db } from "../db/index.js";
import { notifications, parcels } from "../db/schema.js";
import { env } from "../env.js";
import { fetchParcelTracking, HelthjemApiError } from "../helthjem/client.js";
import { normalizeParcel } from "../helthjem/normalize.js";
import { sendTestEmail } from "../mail.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { pollOnce } from "../poller/index.js";
import { sendPushToUser } from "../push/index.js";
import { publishNotification } from "../realtime.js";

const lab = new Hono<{ Variables: AuthVariables }>();

lab.use("*", requireAuth);

lab.get("/status", (c) => {
  return c.json({
    smtpConfigured: Boolean(env.smtpUser && env.smtpPass),
    vapidConfigured: Boolean(env.vapidPublicKey && env.vapidPrivateKey),
    pollIntervalMs: env.pollIntervalMs,
    emailFrom: env.emailFrom,
    webOrigin: env.webOrigin,
    betterAuthUrl: env.betterAuthUrl,
  });
});

lab.post("/track", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    trackingNumber?: unknown;
  } | null;
  const trackingNumber =
    typeof body?.trackingNumber === "string" ? body.trackingNumber.trim() : "";

  if (!trackingNumber) {
    return c.json({ error: "validation_error", message: "trackingNumber is required" }, 400);
  }

  try {
    const raw = await fetchParcelTracking(trackingNumber);
    if (!raw) {
      return c.json(
        { error: "not_found", message: "No shipment found", trackingNumber },
        404,
      );
    }
    return c.json({ raw, normalized: normalizeParcel(raw) });
  } catch (err) {
    if (err instanceof HelthjemApiError) {
      return c.json({ error: "upstream_error", message: err.message }, 502);
    }
    throw err;
  }
});

lab.post("/poll", async (c) => {
  const result = await pollOnce({ force: true });
  return c.json({ ok: true, ...result });
});

lab.post("/notify", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => null)) as {
    title?: unknown;
    message?: unknown;
    push?: unknown;
  } | null;

  const title =
    typeof body?.title === "string" && body.title.trim()
      ? body.title.trim()
      : "Test alert";
  const message =
    typeof body?.message === "string" && body.message.trim()
      ? body.message.trim()
      : "This is a test notification from the Lab.";
  const push = body?.push !== false;

  const [parcel] = await db
    .select()
    .from(parcels)
    .where(eq(parcels.userId, user.id))
    .orderBy(desc(parcels.createdAt))
    .limit(1);

  const id = randomUUID();
  await db.insert(notifications).values({
    id,
    userId: user.id,
    parcelId: parcel?.id ?? null,
    title,
    body: message,
    createdAt: new Date(),
  });

  const liveDelivered = publishNotification(user.id, {
    id,
    title,
    body: message,
    parcelId: parcel?.id ?? null,
  });

  let pushResult = null;
  if (push) {
    pushResult = await sendPushToUser(user.id, {
      title,
      body: message,
      parcelId: parcel?.id ?? null,
      url: parcel ? `/parcels/${parcel.id}` : "/notifications",
    });
  }

  const pushErrors = pushResult?.errors ?? [];
  const fcmBlocked = pushErrors.some(
    (e) =>
      e.includes("ETIMEDOUT") ||
      e.includes("ENETUNREACH") ||
      e.includes("fetch failed") ||
      e.toLowerCase().includes("timeout"),
  );

  return c.json({
    ok: true,
    notificationId: id,
    parcelId: parcel?.id ?? null,
    liveDelivered,
    push: pushResult,
    hint:
      pushResult && pushResult.deviceCount === 0
        ? "No browser subscription yet. Click Enable browser push first, allow notifications, then retry."
        : fcmBlocked
          ? "Google FCM (Chrome/Vivaldi Web Push) is unreachable from this network. Live in-tab alerts still work while VueTrack is open."
          : liveDelivered === 0
            ? "No live browser tab connected. Keep Lab open, then retry — or fix FCM/network for background push."
            : undefined,
  });
});

lab.post("/email", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => null)) as {
    to?: unknown;
    subject?: unknown;
    message?: unknown;
  } | null;

  const to =
    typeof body?.to === "string" && body.to.trim()
      ? body.to.trim()
      : user.email;
  const subject =
    typeof body?.subject === "string" && body.subject.trim()
      ? body.subject.trim()
      : "VueTrack lab test email";
  const message =
    typeof body?.message === "string" && body.message.trim()
      ? body.message.trim()
      : `Hello from VueTrack lab at ${new Date().toISOString()}`;

  try {
    await sendTestEmail(to, subject, message);
    return c.json({ ok: true, to });
  } catch (err) {
    return c.json(
      {
        error: "email_failed",
        message: err instanceof Error ? err.message : "Failed to send email",
      },
      502,
    );
  }
});

export default lab;
