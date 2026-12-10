import { createClient } from "@libsql/client";

const c = createClient({ url: "file:./data/app.db" });
const d = await c.execute(
  "select id, user_id, channel, substr(endpoint_or_token,1,80) as endpoint from device_tokens",
);
console.log("devices", d.rows);
const n = await c.execute(
  "select id, title, body, created_at from notifications order by created_at desc limit 5",
);
console.log("notifications", n.rows);
