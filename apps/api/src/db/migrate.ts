import "dotenv/config";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const url = process.env.DATABASE_URL ?? "file:./data/app.db";

if (url.startsWith("file:")) {
  const filePath = url.replace(/^file:/, "");
  mkdirSync(dirname(resolve(filePath)), { recursive: true });
}

const client = createClient({ url });
const db = drizzle(client);

await migrate(db, { migrationsFolder: resolve(__dirname, "../../drizzle") });
console.log("Migrations applied.");
process.exit(0);
