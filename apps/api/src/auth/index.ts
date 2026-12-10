import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, magicLink } from "better-auth/plugins";
import { db } from "../db/index.js";
import * as schema from "../db/schema.js";
import { env } from "../env.js";
import { sendMagicLinkEmail } from "../mail.js";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  secret: env.betterAuthSecret,
  baseURL: env.betterAuthUrl,
  trustedOrigins: [
    env.webOrigin,
    env.betterAuthUrl,
    "vuetrack://",
    "vuetrack://auth/callback",
  ],
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await sendMagicLinkEmail(email, url, { includeAndroidDeepLink: true });
      },
    }),
    bearer(),
  ],
});

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};
