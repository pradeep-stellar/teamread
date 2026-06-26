import type { Env, TenantKey } from "../env";
import { requireUser } from "../auth";
import { getAllSettings, getSetting, setSetting } from "../db";
import { clampRefreshMinutes } from "../rss-poll-job";
import { Hono } from "hono";
import type { AccessUser } from "../db";

const EDITABLE_KEYS: TenantKey[] = [
  "org_name",
  "timezone",
  "app_hostname",
  "email_domain",
  "access_team_name",
  "rss_refresh_minutes",
];

async function requireAdmin(
  db: D1Database,
  user: AccessUser,
): Promise<boolean> {
  const row = await db
    .prepare("SELECT is_admin FROM users WHERE email = ?")
    .bind(user.email)
    .first<{ is_admin: number }>();
  return row?.is_admin === 1;
}

export function createSettingsApp(): Hono<{
  Bindings: Env;
  Variables: { user: AccessUser | null };
}> {
  const settings = new Hono<{
    Bindings: Env;
    Variables: { user: AccessUser | null };
  }>();

  settings.get("/status", async (c) => {
    const complete = (await getSetting(c.env.DB, "setup_complete")) === "true";
    const org = await getSetting(c.env.DB, "org_name");
    return c.json({ setup_complete: complete, org_name: org });
  });

  settings.get("/", async (c) => {
    const user = requireUser(c);
    if (!(await requireAdmin(c.env.DB, user))) {
      return c.json({ error: "Admin required" }, 403);
    }
    return c.json({ settings: await getAllSettings(c.env.DB) });
  });

  settings.patch("/", async (c) => {
    const user = requireUser(c);
    if (!(await requireAdmin(c.env.DB, user))) {
      return c.json({ error: "Admin required" }, 403);
    }

    const body = await c.req.json<Partial<Record<TenantKey, string>>>();
    for (const key of EDITABLE_KEYS) {
      if (body[key] === undefined) continue;
      let value = body[key]!;
      if (key === "rss_refresh_minutes") {
        value = String(clampRefreshMinutes(Number.parseInt(value, 10) || 15));
      }
      await setSetting(c.env.DB, key, value);
    }

    return c.json({ settings: await getAllSettings(c.env.DB) });
  });

  return settings;
}
