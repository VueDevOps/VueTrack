import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { auth } from "../auth/index.js";
import { db } from "../db/index.js";
import { session, user, verification } from "../db/schema.js";
import { sendMobileCodeEmail } from "../mail.js";

const mobileAuth = new Hono();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Email-safe HTTP bridge for deep links (optional). Gmail often blocks custom schemes
 * and localhost; prefer the 6-digit code flow for Android.
 */
mobileAuth.get("/open", (c) => {
  const token = (c.req.query("token") ?? "").trim();
  if (!token) {
    return c.html(
      `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;background:#020305;color:#e2e8f0;padding:24px"><p>Missing token.</p></body>`,
      400,
    );
  }

  const deepLink = `vuetrack://auth/callback?token=${encodeURIComponent(token)}`;
  const intentLink = `intent://auth/callback?token=${encodeURIComponent(token)}#Intent;scheme=vuetrack;package=je.vu.vuetrack;end`;

  return c.html(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Open VueTrack</title>
  <style>
    body{font-family:Inter,Segoe UI,sans-serif;background:#020305;color:#e2e8f0;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{max-width:420px;width:100%;background:#0a0e17;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:24px}
    .brand{font-family:Consolas,monospace;color:#10b981;margin:0 0 8px}
    a.btn{display:block;text-align:center;background:#3b82f6;color:#fff;text-decoration:none;padding:14px 16px;border-radius:10px;font-weight:600;margin-top:16px}
    a.secondary{display:block;text-align:center;color:#8b5cf6;margin-top:14px}
    p{color:#8b9bb4;line-height:1.5}
  </style>
</head>
<body>
  <div class="card">
    <p class="brand">&gt; VueTrack_</p>
    <h1 style="margin:0 0 12px;font-size:22px;color:#e2e8f0">Open the Android app</h1>
    <p>If nothing happens, go back to VueTrack and enter the 6-digit code from your email.</p>
    <a class="btn" id="open" href="${deepLink}">Open VueTrack</a>
    <a class="secondary" href="${intentLink}">Use Android intent link</a>
  </div>
  <script>
    setTimeout(function () { window.location.href = ${JSON.stringify(deepLink)}; }, 300);
  </script>
</body>
</html>`);
});

/**
 * Android sign-in step 1: email a 6-digit code (Gmail-safe; no link required).
 */
mobileAuth.post("/request", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  if (!email || !email.includes("@")) {
    return c.json({ error: "validation_error", message: "Valid email is required" }, 400);
  }

  const code = String(randomInt(100000, 999999));
  const identifier = `mobile-otp:${email}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.delete(verification).where(eq(verification.identifier, identifier));
  await db.insert(verification).values({
    id: randomUUID(),
    identifier,
    value: code,
    expiresAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await sendMobileCodeEmail(email, code);
  console.log(`[mobile-auth] code for ${email}: ${code}`);

  return c.json({ ok: true });
});

async function ensureUser(email: string): Promise<{ id: string; email: string; name: string }> {
  const existing = await db.select().from(user).where(eq(user.email, email)).limit(1);
  if (existing[0]) {
    return {
      id: existing[0].id,
      email: existing[0].email,
      name: existing[0].name,
    };
  }

  const id = randomUUID().replace(/-/g, "").slice(0, 32);
  const now = new Date();
  await db.insert(user).values({
    id,
    name: "",
    email,
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
  });
  return { id, email, name: "" };
}

async function createBearerSession(userId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(Date.now() + 60 * 60 * 24 * 7 * 1000);
  await db.insert(session).values({
    id: randomUUID().replace(/-/g, "").slice(0, 32),
    token,
    userId,
    expiresAt,
    createdAt: now,
    updatedAt: now,
    ipAddress: "",
    userAgent: "vuetrack-android",
  });
  return token;
}

/**
 * Android sign-in step 2: verify 6-digit code OR Better Auth magic-link token.
 */
mobileAuth.post("/verify", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    token?: unknown;
    email?: unknown;
    code?: unknown;
  } | null;

  const email =
    typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const token = typeof body?.token === "string" ? body.token.trim() : "";

  if (email && code) {
    const identifier = `mobile-otp:${email}`;
    const [row] = await db
      .select()
      .from(verification)
      .where(eq(verification.identifier, identifier))
      .limit(1);

    if (!row || row.value !== code) {
      return c.json(
        { error: "unauthorized", message: "Invalid code" },
        401,
      );
    }
    if (row.expiresAt.getTime() < Date.now()) {
      await db.delete(verification).where(eq(verification.identifier, identifier));
      return c.json(
        { error: "unauthorized", message: "Code expired — request a new one" },
        401,
      );
    }

    await db.delete(verification).where(eq(verification.identifier, identifier));
    const u = await ensureUser(email);
    const sessionToken = await createBearerSession(u.id);
    return c.json({
      token: sessionToken,
      user: { id: u.id, email: u.email, name: u.name },
    });
  }

  if (!token) {
    return c.json(
      {
        error: "validation_error",
        message: "Provide email+code, or a magic-link token",
      },
      400,
    );
  }

  try {
    const result = await auth.api.magicLinkVerify({
      query: {
        token,
      },
      headers: c.req.raw.headers,
      asResponse: false,
    });

    const sess = (result as { session?: { token?: string }; user?: unknown })
      ?.session;
    const u = (result as { user?: { id: string; email: string; name: string } })
      ?.user;

    if (!sess?.token || !u) {
      return c.json(
        { error: "unauthorized", message: "Invalid or expired magic link" },
        401,
      );
    }

    return c.json({
      token: sess.token,
      user: {
        id: u.id,
        email: u.email,
        name: u.name,
      },
    });
  } catch (err) {
    console.error("mobile magic-link verify failed", err);
    return c.json(
      {
        error: "unauthorized",
        message:
          err instanceof Error ? err.message : "Invalid or expired magic link",
      },
      401,
    );
  }
});

export default mobileAuth;
