import { config as loadEnv } from "dotenv";
import { randomBytes } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Always load apps/api/.env regardless of process cwd (npm workspaces / tsx watch).
loadEnv({ path: resolve(apiRoot, ".env") });

const defaultDbPath = resolve(apiRoot, "data", "app.db").replace(/\\/g, "/");

export const env = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL ?? `file:${defaultDbPath}`,
  betterAuthSecret:
    process.env.BETTER_AUTH_SECRET ?? randomBytes(32).toString("hex"),
  betterAuthUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  smtpHost: process.env.SMTP_HOST ?? "smtp.purelymail.com",
  smtpPort: Number(process.env.SMTP_PORT) || 465,
  smtpSecure: process.env.SMTP_SECURE !== "false",
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "VueTrack <login@vu.je>",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:login@vu.je",
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS) || 5 * 60 * 1000,
  /** Path to Firebase service-account JSON for Android FCM. Optional. */
  firebaseServiceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH ?? "",
};

if (!process.env.BETTER_AUTH_SECRET) {
  console.warn(
    "[env] BETTER_AUTH_SECRET not set — using ephemeral secret (sessions reset on restart)",
  );
}
