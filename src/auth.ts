import type { Context, Next } from "hono";
import type { Env } from "./env";
import { getAccessUser, isSetupComplete, type AccessUser } from "./db";

export async function authMiddleware(
  c: Context<{ Bindings: Env; Variables: { user: AccessUser | null } }>,
  next: Next,
) {
  const path = new URL(c.req.url).pathname;
  if (path === "/health" || path.startsWith("/setup")) {
    return next();
  }

  const complete = await isSetupComplete(c.env.DB);
  if (!complete) {
    return c.json({ error: "Setup not complete", redirect: "/setup" }, 503);
  }

  let user = getAccessUser(c.req.raw);

  if (!user && c.env.ENVIRONMENT !== "production") {
    user = { email: "dev@localhost", name: "Dev User" };
  }

  if (!user && c.env.ENVIRONMENT === "production") {
    return c.json({ error: "Unauthorized — Zero Trust Access required" }, 401);
  }

  if (user) {
    await c.env.DB.prepare(
      `INSERT INTO users (email, display_name, is_admin)
       VALUES (?, ?, 0)
       ON CONFLICT(email) DO UPDATE SET
         display_name = COALESCE(excluded.display_name, users.display_name)`,
    )
      .bind(user.email, user.name ?? user.email)
      .run();
  }

  c.set("user", user);
  return next();
}

export function requireUser(
  c: Context<{ Bindings: Env; Variables: { user: AccessUser | null } }>,
): AccessUser {
  const user = c.get("user");
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
