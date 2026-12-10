import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { db } from "../db/index.js";
import { deviceTokens } from "../db/schema.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const routes = new Hono<{ Variables: AuthVariables }>();

routes.use("*", requireAuth);

routes.get("/", async (c) => {
  const user = c.get("user");
  const rows = await db
    .select({
      id: deviceTokens.id,
      channel: deviceTokens.channel,
      createdAt: deviceTokens.createdAt,
    })
    .from(deviceTokens)
    .where(eq(deviceTokens.userId, user.id));

  return c.json({ devices: rows });
});

routes.post("/", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => null)) as {
    channel?: unknown;
    endpointOrToken?: unknown;
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  } | null;

  const channel = body?.channel === "fcm" ? "fcm" : "web_push";
  const endpointOrToken =
    typeof body?.endpointOrToken === "string"
      ? body.endpointOrToken.trim()
      : typeof body?.endpoint === "string"
        ? body.endpoint.trim()
        : "";

  if (!endpointOrToken) {
    return c.json(
      { error: "validation_error", message: "endpointOrToken is required" },
      400,
    );
  }

  let keysJson: string | null = null;
  if (channel === "web_push") {
    const keys = body?.keys;
    if (typeof keys?.p256dh !== "string" || typeof keys?.auth !== "string") {
      return c.json(
        {
          error: "validation_error",
          message: "keys.p256dh and keys.auth are required for web_push",
        },
        400,
      );
    }
    keysJson = JSON.stringify({ p256dh: keys.p256dh, auth: keys.auth });
  }

  const existing = await db
    .select()
    .from(deviceTokens)
    .where(eq(deviceTokens.endpointOrToken, endpointOrToken))
    .limit(1);

  if (existing[0]) {
    await db
      .update(deviceTokens)
      .set({
        userId: user.id,
        channel,
        keysJson,
      })
      .where(eq(deviceTokens.id, existing[0].id));

    return c.json({ id: existing[0].id, channel });
  }

  const id = randomUUID();
  await db.insert(deviceTokens).values({
    id,
    userId: user.id,
    channel,
    endpointOrToken,
    keysJson,
    createdAt: new Date(),
  });

  return c.json({ id, channel }, 201);
});

routes.delete("/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");

  const [row] = await db
    .select()
    .from(deviceTokens)
    .where(and(eq(deviceTokens.id, id), eq(deviceTokens.userId, user.id)))
    .limit(1);

  if (!row) {
    return c.json({ error: "not_found", message: "Device not found" }, 404);
  }

  await db.delete(deviceTokens).where(eq(deviceTokens.id, id));
  return c.json({ ok: true });
});

export default routes;
