import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const me = new Hono<{ Variables: AuthVariables }>();

me.get("/", requireAuth, (c) => {
  const user = c.get("user");
  return c.json({ user });
});

export default me;
