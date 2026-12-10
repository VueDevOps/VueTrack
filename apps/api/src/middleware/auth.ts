import { createMiddleware } from "hono/factory";
import { auth, type SessionUser } from "../auth/index.js";

export type AuthVariables = {
  user: SessionUser;
  sessionToken: string;
};

export const requireAuth = createMiddleware<{ Variables: AuthVariables }>(
  async (c, next) => {
    const session = await auth.api.getSession({
      headers: c.req.raw.headers,
    });

    if (!session?.user) {
      return c.json({ error: "unauthorized", message: "Sign in required" }, 401);
    }

    c.set("user", {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    });
    c.set("sessionToken", session.session.token);

    await next();
  },
);
