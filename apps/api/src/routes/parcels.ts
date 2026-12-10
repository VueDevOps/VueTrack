import { eq, and, desc } from "drizzle-orm";
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { db } from "../db/index.js";
import { parcels } from "../db/schema.js";
import { fetchParcelTracking, HelthjemApiError } from "../helthjem/client.js";
import { normalizeParcel } from "../helthjem/normalize.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const routes = new Hono<{ Variables: AuthVariables }>();

routes.use("*", requireAuth);

function mapParcel(row: typeof parcels.$inferSelect, snapshotOverride?: unknown) {
  return {
    id: row.id,
    trackingNumber: row.trackingNumber,
    label: row.label,
    pickupCode: row.pickupCode,
    lastStatus: row.lastStatus,
    lastEventAt: row.lastEventAt,
    snapshot:
      snapshotOverride ??
      (row.lastSnapshotJson
        ? (JSON.parse(row.lastSnapshotJson) as unknown)
        : null),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

routes.get("/", async (c) => {
  const user = c.get("user");
  const rows = await db
    .select()
    .from(parcels)
    .where(eq(parcels.userId, user.id))
    .orderBy(desc(parcels.createdAt));

  return c.json({
    parcels: rows.map((row) => mapParcel(row)),
  });
});

routes.post("/", async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => null)) as {
    trackingNumber?: unknown;
    label?: unknown;
    pickupCode?: unknown;
  } | null;
  const trackingNumber =
    typeof body?.trackingNumber === "string"
      ? body.trackingNumber.trim()
      : "";
  const label =
    typeof body?.label === "string" && body.label.trim()
      ? body.label.trim()
      : null;
  const pickupCode =
    typeof body?.pickupCode === "string" && body.pickupCode.trim()
      ? body.pickupCode.trim()
      : null;

  if (!trackingNumber) {
    return c.json({ error: "validation_error", message: "trackingNumber is required" }, 400);
  }

  try {
    const raw = await fetchParcelTracking(trackingNumber);
    if (raw == null) {
      return c.json(
        {
          error: "not_found",
          message: "No shipment found for this tracking number",
          trackingNumber,
        },
        404,
      );
    }

    const snapshot = normalizeParcel(raw);
    const existing = await db
      .select()
      .from(parcels)
      .where(
        and(
          eq(parcels.userId, user.id),
          eq(parcels.trackingNumber, snapshot.trackingNumber),
        ),
      )
      .limit(1);

    if (existing[0]) {
      if (pickupCode && !existing[0].pickupCode) {
        await db
          .update(parcels)
          .set({ pickupCode, updatedAt: new Date() })
          .where(eq(parcels.id, existing[0].id));
        const [updated] = await db
          .select()
          .from(parcels)
          .where(eq(parcels.id, existing[0].id))
          .limit(1);
        return c.json(mapParcel(updated!), 200);
      }
      return c.json(
        { error: "conflict", message: "Parcel already tracked", id: existing[0].id },
        409,
      );
    }

    const id = randomUUID();
    const now = new Date();
    await db.insert(parcels).values({
      id,
      userId: user.id,
      trackingNumber: snapshot.trackingNumber,
      label,
      pickupCode,
      lastStatus: snapshot.status,
      lastEventAt: snapshot.events[0]?.createdAt ?? null,
      lastSnapshotJson: JSON.stringify(snapshot),
      createdAt: now,
      updatedAt: now,
    });

    return c.json(
      {
        id,
        trackingNumber: snapshot.trackingNumber,
        label,
        pickupCode,
        lastStatus: snapshot.status,
        lastEventAt: snapshot.events[0]?.createdAt ?? null,
        snapshot,
      },
      201,
    );
  } catch (err) {
    if (err instanceof HelthjemApiError) {
      return c.json({ error: "upstream_error", message: err.message }, 502);
    }
    throw err;
  }
});

routes.patch("/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const body = (await c.req.json().catch(() => null)) as {
    label?: unknown;
    pickupCode?: unknown;
  } | null;

  const [row] = await db
    .select()
    .from(parcels)
    .where(and(eq(parcels.id, id), eq(parcels.userId, user.id)))
    .limit(1);

  if (!row) {
    return c.json({ error: "not_found", message: "Parcel not found" }, 404);
  }

  const updates: {
    label?: string | null;
    pickupCode?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (typeof body?.label === "string") {
    updates.label = body.label.trim() || null;
  }
  if (typeof body?.pickupCode === "string") {
    updates.pickupCode = body.pickupCode.trim() || null;
  }

  await db.update(parcels).set(updates).where(eq(parcels.id, id));
  const [updated] = await db
    .select()
    .from(parcels)
    .where(eq(parcels.id, id))
    .limit(1);

  return c.json(mapParcel(updated!));
});

routes.get("/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");

  const [row] = await db
    .select()
    .from(parcels)
    .where(and(eq(parcels.id, id), eq(parcels.userId, user.id)))
    .limit(1);

  if (!row) {
    return c.json({ error: "not_found", message: "Parcel not found" }, 404);
  }

  try {
    const raw = await fetchParcelTracking(row.trackingNumber);
    if (raw) {
      const snapshot = normalizeParcel(raw);
      const now = new Date();
      await db
        .update(parcels)
        .set({
          lastStatus: snapshot.status,
          lastEventAt: snapshot.events[0]?.createdAt ?? null,
          lastSnapshotJson: JSON.stringify(snapshot),
          updatedAt: now,
        })
        .where(eq(parcels.id, row.id));

      return c.json({
        ...mapParcel(row, snapshot),
        lastStatus: snapshot.status,
        lastEventAt: snapshot.events[0]?.createdAt ?? null,
        updatedAt: now,
      });
    }
  } catch (err) {
    console.error("Failed to refresh parcel", row.trackingNumber, err);
  }

  return c.json(mapParcel(row));
});

routes.delete("/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");

  const [row] = await db
    .select()
    .from(parcels)
    .where(and(eq(parcels.id, id), eq(parcels.userId, user.id)))
    .limit(1);

  if (!row) {
    return c.json({ error: "not_found", message: "Parcel not found" }, 404);
  }

  await db.delete(parcels).where(eq(parcels.id, id));
  return c.json({ ok: true });
});

export default routes;
