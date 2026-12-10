import { eq, isNull, ne, or } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "../db/index.js";
import { notifications, parcels } from "../db/schema.js";
import { env } from "../env.js";
import { fetchParcelTracking } from "../helthjem/client.js";
import { normalizeParcel } from "../helthjem/normalize.js";
import type { TrackingResponse } from "../helthjem/types.js";
import { sendPushToUser } from "../push/index.js";
import { publishNotification } from "../realtime.js";

function snapshotFingerprint(snapshot: TrackingResponse): string {
  const latest = snapshot.events[0];
  return `${snapshot.status}|${latest?.createdAt ?? ""}|${latest?.description ?? ""}`;
}

function previousFingerprint(json: string | null): string | null {
  if (!json) return null;
  try {
    return snapshotFingerprint(JSON.parse(json) as TrackingResponse);
  } catch {
    return null;
  }
}

function isQuietHours(now = new Date()): boolean {
  const hour = now.getHours();
  return hour >= 0 && hour < 6;
}

export async function pollOnce(options?: { force?: boolean }): Promise<{
  checked: number;
  updated: number;
  skippedQuietHours: boolean;
}> {
  if (!options?.force && isQuietHours()) {
    return { checked: 0, updated: 0, skippedQuietHours: true };
  }

  let checked = 0;
  let updated = 0;

  const rows = await db
    .select()
    .from(parcels)
    .where(
      or(isNull(parcels.lastStatus), ne(parcels.lastStatus, "DELIVERED")),
    );

  for (const row of rows) {
    checked += 1;
    try {
      const raw = await fetchParcelTracking(row.trackingNumber);
      if (!raw) continue;

      const snapshot = normalizeParcel(raw);
      const nextFp = snapshotFingerprint(snapshot);
      const prevFp = previousFingerprint(row.lastSnapshotJson);

      if (prevFp === nextFp) {
        continue;
      }
      updated += 1;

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

      const label = row.label || row.trackingNumber;
      const title = `${label} updated`;
      const body =
        snapshot.events[0]?.description ??
        `Status is now ${snapshot.status}`;

      const notificationId = randomUUID();
      await db.insert(notifications).values({
        id: notificationId,
        userId: row.userId,
        parcelId: row.id,
        title,
        body,
        createdAt: now,
      });

      publishNotification(row.userId, {
        id: notificationId,
        title,
        body,
        parcelId: row.id,
      });

      await sendPushToUser(row.userId, {
        title,
        body,
        parcelId: row.id,
        url: `/parcels/${row.id}`,
      });
    } catch (err) {
      console.error("Poller error for", row.trackingNumber, err);
    }
  }

  return { checked, updated, skippedQuietHours: false };
}

let timer: ReturnType<typeof setInterval> | null = null;

export function startPoller(): void {
  console.log(
    `[poller] starting (interval ${Math.round(env.pollIntervalMs / 1000)}s)`,
  );

  const run = () => {
    void pollOnce().catch((err) => {
      console.error("[poller] cycle failed", err);
    });
  };

  setTimeout(run, 15_000);
  timer = setInterval(run, env.pollIntervalMs);
}

export function stopPoller(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
