import webpush from "web-push";
import { eq } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { db } from "../db/index.js";
import { deviceTokens, type DeviceToken } from "../db/schema.js";
import { env } from "../env.js";

if (env.vapidPublicKey && env.vapidPrivateKey) {
  webpush.setVapidDetails(
    env.vapidSubject,
    env.vapidPublicKey,
    env.vapidPrivateKey,
  );
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  parcelId?: string | null;
};

type FirebaseAdminApp = {
  messaging: () => {
    send: (message: {
      token: string;
      notification: { title: string; body: string };
      data?: Record<string, string>;
    }) => Promise<string>;
  };
};

let firebaseApp: FirebaseAdminApp | null | undefined;

async function getFirebaseApp(): Promise<FirebaseAdminApp | null> {
  if (firebaseApp !== undefined) return firebaseApp;
  if (!env.firebaseServiceAccountPath) {
    firebaseApp = null;
    return null;
  }

  try {
    const [{ getApps, initializeApp, cert, getApp }, { getMessaging }] =
      await Promise.all([
        import("firebase-admin/app"),
        import("firebase-admin/messaging"),
      ]);
    const raw = readFileSync(env.firebaseServiceAccountPath, "utf8");
    const serviceAccount = JSON.parse(raw) as object;
    if (!getApps().length) {
      initializeApp({
        credential: cert(serviceAccount as never),
      });
    }
    const app = getApp();
    firebaseApp = {
      messaging: () => getMessaging(app),
    } as FirebaseAdminApp;
    return firebaseApp;
  } catch (err) {
    console.warn("[push] Firebase Admin not available:", err);
    firebaseApp = null;
    return null;
  }
}

async function sendFcm(token: string, payload: PushPayload): Promise<void> {
  const app = await getFirebaseApp();
  if (!app) {
    throw new Error(
      "FCM not configured — set FIREBASE_SERVICE_ACCOUNT_PATH to a service-account JSON",
    );
  }

  await app.messaging().send({
    token,
    notification: {
      title: payload.title,
      body: payload.body,
    },
    data: {
      url: payload.url ?? "/notifications",
      parcelId: payload.parcelId ?? "",
    },
  });
}

async function sendWebPush(
  device: DeviceToken,
  payload: PushPayload,
): Promise<void> {
  if (!env.vapidPublicKey || !env.vapidPrivateKey) {
    return;
  }

  const keys = device.keysJson
    ? (JSON.parse(device.keysJson) as { p256dh: string; auth: string })
    : null;

  if (!keys) {
    return;
  }

  try {
    await webpush.sendNotification(
      {
        endpoint: device.endpointOrToken,
        keys: {
          p256dh: keys.p256dh,
          auth: keys.auth,
        },
      },
      JSON.stringify(payload),
    );
  } catch (err: unknown) {
    const statusCode =
      err && typeof err === "object" && "statusCode" in err
        ? Number((err as { statusCode: number }).statusCode)
        : 0;

    if (statusCode === 404 || statusCode === 410) {
      await db.delete(deviceTokens).where(eq(deviceTokens.id, device.id));
      throw new Error(`Subscription expired (${statusCode}) — re-enable browser push`);
    }

    console.error("Web Push failed for device", device.id, err);
    let message = `Web Push failed for device ${device.id}`;
    if (err instanceof Error) {
      message = err.message || err.name;
      if ("code" in err && err.code) {
        message = `${String(err.code)}: ${message || "network error contacting FCM"}`;
      }
      if ("errors" in err && Array.isArray((err as { errors: unknown[] }).errors)) {
        const nested = (err as { errors: Array<{ code?: string; message?: string }> })
          .errors[0];
        if (nested?.code) {
          message = `${nested.code}: cannot reach Google FCM push servers`;
        }
      }
    }
    throw new Error(message);
  }
}

export type PushSendResult = {
  deviceCount: number;
  webPushCount: number;
  fcmCount: number;
  errors: string[];
};

export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
): Promise<PushSendResult> {
  const devices = await db
    .select()
    .from(deviceTokens)
    .where(eq(deviceTokens.userId, userId));

  const result: PushSendResult = {
    deviceCount: devices.length,
    webPushCount: 0,
    fcmCount: 0,
    errors: [],
  };

  if (devices.length === 0) {
    result.errors.push("No registered devices for this user");
    return result;
  }

  await Promise.all(
    devices.map(async (device) => {
      try {
        if (device.channel === "web_push") {
          result.webPushCount += 1;
          if (!env.vapidPublicKey || !env.vapidPrivateKey) {
            result.errors.push(`Skipped web_push ${device.id}: missing VAPID`);
            return;
          }
          await sendWebPush(device, payload);
        } else if (device.channel === "fcm") {
          result.fcmCount += 1;
          await sendFcm(device.endpointOrToken, payload);
        }
      } catch (err) {
        result.errors.push(
          err instanceof Error ? err.message : `Push failed for ${device.id}`,
        );
      }
    }),
  );

  return result;
}
