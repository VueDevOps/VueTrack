import { and, desc, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import { notifications } from "../db/schema.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { subscribeRealtime } from "../realtime.js";

const routes = new Hono<{ Variables: AuthVariables }>();

routes.use("*", requireAuth);

routes.get("/stream", async (c) => {
  const user = c.get("user");
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
        );
      };

      send({ type: "connected" });
      const unsubscribe = subscribeRealtime(user.id, send);

      const ping = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(ping);
          unsubscribe();
        }
      }, 15_000);

      const close = () => {
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      c.req.raw.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
});

routes.get("/", async (c) => {
  const user = c.get("user");
  const unreadOnly = c.req.query("unread") === "true";

  const rows = await db
    .select()
    .from(notifications)
    .where(
      unreadOnly
        ? and(eq(notifications.userId, user.id), isNull(notifications.readAt))
        : eq(notifications.userId, user.id),
    )
    .orderBy(desc(notifications.createdAt))
    .limit(100);

  const unreadCount = (
    await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)))
  ).length;

  return c.json({
    unreadCount,
    notifications: rows.map((n) => ({
      id: n.id,
      parcelId: n.parcelId,
      title: n.title,
      body: n.body,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  });
});

routes.post("/read-all", async (c) => {
  const user = c.get("user");
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));

  return c.json({ ok: true });
});

routes.post("/:id/read", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");

  const [row] = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
    .limit(1);

  if (!row) {
    return c.json({ error: "not_found", message: "Notification not found" }, 404);
  }

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(eq(notifications.id, id));

  return c.json({ ok: true });
});

export default routes;
