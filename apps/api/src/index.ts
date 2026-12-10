import { serve } from "@hono/node-server";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import app from "./app.js";
import { env } from "./env.js";
import { startPoller } from "./poller/index.js";

if (env.databaseUrl.startsWith("file:")) {
  const filePath = env.databaseUrl.replace(/^file:/, "");
  mkdirSync(dirname(resolve(filePath)), { recursive: true });
}

const hostname = process.env.HOST ?? "127.0.0.1";

console.log(`helthjem-api listening on http://${hostname}:${env.port}`);

serve({
  fetch: app.fetch,
  port: env.port,
  hostname,
});

startPoller();
