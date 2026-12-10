import nodemailer from "nodemailer";
import { env } from "./env.js";

function extractToken(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.searchParams.get("token");
  } catch {
    return null;
  }
}

export async function sendMobileCodeEmail(email: string, code: string) {
  const html = `
    <div style="font-family: Inter, Segoe UI, sans-serif; color: #e2e8f0; background:#020305; padding:24px; line-height:1.5;">
      <div style="max-width:480px;margin:0 auto;background:#0a0e17;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:24px;">
        <p style="font-family: Consolas, monospace; color:#10b981; margin:0 0 8px;">&gt; VueTrack_</p>
        <h1 style="font-size:22px;margin:0 0 12px;color:#e2e8f0;">Your sign-in code</h1>
        <p style="color:#8b9bb4;">Enter this code in the VueTrack Android app:</p>
        <p style="font-size:36px;letter-spacing:8px;font-weight:700;color:#e2e8f0;margin:20px 0;font-family:Consolas,monospace;">${code}</p>
        <p style="color:#8b9bb4;font-size:13px;">Expires in 10 minutes. If you did not request this, ignore the email.</p>
      </div>
    </div>
  `;

  const text = `Your VueTrack sign-in code: ${code}\n\nEnter it in the Android app. Expires in 10 minutes.`;

  if (!env.smtpUser || !env.smtpPass) {
    console.log("\n========== MOBILE CODE (SMTP not configured) ==========");
    console.log(`To: ${email}`);
    console.log(`Code: ${code}`);
    console.log("=======================================================\n");
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  await transporter.sendMail({
    from: env.emailFrom,
    to: email,
    subject: `${code} is your VueTrack code`,
    html,
    text,
  });
}

export async function sendMagicLinkEmail(
  email: string,
  url: string,
  options?: { includeAndroidDeepLink?: boolean },
) {
  const token = extractToken(url);
  // Gmail blocks custom schemes; use an HTTP bridge (prod URL or local adb reverse).
  const publicBase = env.betterAuthUrl.replace(/\/$/, "");
  const androidHttpLink =
    options?.includeAndroidDeepLink !== false && token
      ? `${publicBase}/v1/auth/mobile/open?token=${encodeURIComponent(token)}`
      : null;
  const androidDeepLink =
    options?.includeAndroidDeepLink !== false && token
      ? `vuetrack://auth/callback?token=${encodeURIComponent(token)}`
      : null;

  const html = `
    <div style="font-family: Inter, Segoe UI, sans-serif; color: #e2e8f0; background:#020305; padding:24px; line-height:1.5;">
      <div style="max-width:480px;margin:0 auto;background:#0a0e17;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:24px;">
        <p style="font-family: Consolas, monospace; color:#10b981; margin:0 0 8px;">&gt; VueTrack_</p>
        <h1 style="font-size:22px;margin:0 0 12px;color:#e2e8f0;">Sign in to VueTrack</h1>
        <p style="color:#8b9bb4;">Click a link below to sign in. It expires soon.</p>
        ${
          androidHttpLink
            ? `<p style="margin:16px 0;"><a href="${androidHttpLink}" style="display:inline-block;background:#3b82f6;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:600;">Open in Android app</a></p>
               <p style="color:#8b9bb4;font-size:12px;word-break:break-all;">${androidHttpLink}</p>`
            : ""
        }
        <p><a href="${url}" style="color:#8b5cf6;">Open in browser (PC)</a></p>
        ${
          androidDeepLink
            ? `<p style="color:#8b9bb4;font-size:12px;word-break:break-all;margin-top:12px;">Deep link (if needed): ${androidDeepLink}</p>`
            : ""
        }
        <p style="color:#8b9bb4;font-size:13px;">If you did not request this, ignore the email.</p>
      </div>
    </div>
  `;

  const text = [
    "Sign in to VueTrack:",
    androidHttpLink ? `Android app: ${androidHttpLink}` : null,
    `Browser: ${url}`,
    androidDeepLink ? `Deep link: ${androidDeepLink}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  if (!env.smtpUser || !env.smtpPass) {
    console.log("\n========== MAGIC LINK (SMTP not configured) ==========");
    console.log(`To: ${email}`);
    console.log(`URL: ${url}`);
    if (androidHttpLink) console.log(`Android: ${androidHttpLink}`);
    console.log("======================================================\n");
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  await transporter.sendMail({
    from: env.emailFrom,
    to: email,
    subject: "Sign in to VueTrack",
    html,
    text,
  });
}

export async function sendTestEmail(to: string, subject: string, body: string) {
  if (!env.smtpUser || !env.smtpPass) {
    throw new Error("SMTP is not configured");
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  await transporter.sendMail({
    from: env.emailFrom,
    to,
    subject,
    text: body,
    html: `<pre style="font-family: Consolas, monospace; color:#e2e8f0; background:#020305; padding:16px;">${body}</pre>`,
  });
}
