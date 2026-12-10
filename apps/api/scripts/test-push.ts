import "dotenv/config";
import { createClient } from "@libsql/client";
import webpush from "web-push";

const publicKey = process.env.VAPID_PUBLIC_KEY!;
const privateKey = process.env.VAPID_PRIVATE_KEY!;
const subject = process.env.VAPID_SUBJECT ?? "mailto:login@vu.je";

webpush.setVapidDetails(subject, publicKey, privateKey);

const c = createClient({ url: "file:./data/app.db" });
const d = await c.execute(
  "select id, endpoint_or_token, keys_json from device_tokens limit 1",
);
const row = d.rows[0];
if (!row) {
  console.log("No devices");
  process.exit(1);
}

const keys = JSON.parse(String(row.keys_json));
console.log("Sending to", String(row.endpoint_or_token).slice(0, 80));

try {
  const res = await webpush.sendNotification(
    {
      endpoint: String(row.endpoint_or_token),
      keys: { p256dh: keys.p256dh, auth: keys.auth },
    },
    JSON.stringify({
      title: "VueTrack direct test",
      body: "If you see this, Web Push works",
      url: "/notifications",
    }),
  );
  console.log("OK", res.statusCode, res.body?.toString?.() ?? "");
} catch (err) {
  console.error("FAIL", err);
  process.exit(1);
}
