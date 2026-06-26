import type { Env, TenantKey } from "../env";
import {
  ensureAdminUser,
  getAllSettings,
  getSetting,
  isSetupComplete,
  requireSetupToken,
  setSetting,
} from "../db";
import { ensureDefaultRssRefreshSettings } from "../rss-poll-job";
import { Hono } from "hono";

type SetupStep = {
  id: string;
  title: string;
  complete: boolean;
  message?: string;
};

async function getSetupSteps(db: D1Database): Promise<SetupStep[]> {
  const settings = await getAllSettings(db);

  return [
    {
      id: "welcome",
      title: "Organization",
      complete: Boolean(settings.org_name),
      message: settings.org_name ? `Org: ${settings.org_name}` : undefined,
    },
    {
      id: "app_url",
      title: "App hostname",
      complete: Boolean(settings.app_hostname),
      message: settings.app_hostname,
    },
    {
      id: "email_domain",
      title: "Email domain",
      complete: Boolean(settings.email_domain),
      message: settings.email_domain,
    },
    {
      id: "auth",
      title: "Zero Trust Access",
      complete: Boolean(settings.access_team_name),
      message: settings.access_team_name,
    },
    {
      id: "admin",
      title: "Admin confirmation",
      complete: Boolean(settings.admin_email),
      message: settings.admin_email,
    },
    {
      id: "done",
      title: "Finish setup",
      complete: settings.setup_complete === "true",
    },
  ];
}

function missingSteps(steps: SetupStep[]): string[] {
  return steps.filter((s) => !s.complete && s.id !== "done").map((s) => s.id);
}

export function createSetupApp(): Hono<{ Bindings: Env }> {
  const setup = new Hono<{ Bindings: Env }>();

  setup.use("*", async (c, next) => {
    if (!requireSetupToken(c.req.raw, c.env)) {
      return c.json({ error: "Invalid setup token" }, 403);
    }
    return next();
  });

  setup.get("/status", async (c) => {
    const complete = await isSetupComplete(c.env.DB);
    const steps = await getSetupSteps(c.env.DB);
    const settings = await getAllSettings(c.env.DB);

    return c.json({
      complete,
      missing: complete ? [] : missingSteps(steps),
      steps,
      settings,
    });
  });

  setup.get("/checks", async (c) => {
    const settings = await getAllSettings(c.env.DB);
    const checks: Record<string, { ok: boolean; message: string }> = {};

    if (settings.app_hostname) {
      checks.app_hostname = {
        ok: true,
        message: `Configure DNS/Worker route for ${settings.app_hostname} (manual verification required).`,
      };
    } else {
      checks.app_hostname = {
        ok: false,
        message: "App hostname not set.",
      };
    }

    if (settings.email_domain) {
      checks.email_domain = {
        ok: true,
        message: `Enable Email Routing catch-all on ${settings.email_domain} → teamread Worker. See docs/setup/email-routing.md`,
      };
    } else {
      checks.email_domain = {
        ok: false,
        message: "Email domain not set.",
      };
    }

    if (settings.access_team_name) {
      checks.zero_trust = {
        ok: true,
        message: `Access app expected for ${settings.app_hostname ?? "your hostname"}. See docs/setup/zero-trust.md`,
      };
    } else {
      checks.zero_trust = {
        ok: false,
        message: "Zero Trust not configured.",
      };
    }

    return c.json({ checks });
  });

  setup.patch("/settings", async (c) => {
    if (await isSetupComplete(c.env.DB)) {
      return c.json({ error: "Setup already complete" }, 409);
    }

    const body = await c.req.json<Partial<Record<TenantKey, string>>>();
    const allowed: TenantKey[] = [
      "org_name",
      "timezone",
      "app_hostname",
      "email_domain",
      "access_team_name",
      "demo_rss_url",
    ];

    for (const key of allowed) {
      if (body[key] !== undefined) {
        await setSetting(c.env.DB, key, body[key]!);
      }
    }

    return c.json({ ok: true });
  });

  setup.post("/confirm-admin", async (c) => {
    const body = await c.req.json<{ email: string; name?: string }>();
    if (!body.email) {
      return c.json({ error: "email required" }, 400);
    }

    await ensureAdminUser(c.env.DB, body.email, body.name);
    await setSetting(c.env.DB, "admin_email", body.email);

    return c.json({ ok: true });
  });

  setup.post("/complete", async (c) => {
    const steps = await getSetupSteps(c.env.DB);
    const missing = missingSteps(steps);
    if (missing.length > 0) {
      return c.json({ error: "Incomplete setup", missing }, 400);
    }

    await setSetting(c.env.DB, "setup_complete", "true");
    await ensureDefaultRssRefreshSettings(c.env.DB);

    const demoRss = await getSetting(c.env.DB, "demo_rss_url");
    if (demoRss) {
      const adminEmail =
        (await getSetting(c.env.DB, "admin_email")) ?? "system";
      await c.env.DB.prepare(
        `INSERT INTO subscriptions (id, type, title, url, created_by)
         VALUES (?, 'rss', ?, ?, ?)`,
      )
        .bind(crypto.randomUUID(), "Demo Feed", demoRss, adminEmail)
        .run();
    }

    return c.json({ ok: true, complete: true });
  });

  return setup;
}
