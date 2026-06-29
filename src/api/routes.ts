import type { Env } from "../env";
import { authMiddleware, requireUser } from "../auth";
import { getAccessUser, type AccessUser } from "../db";
import { pollSingleFeed } from "../rss";
import { createSetupApp } from "../setup/routes";
import { createSettingsApp } from "../settings/routes";
import { createCronApp } from "../cron/routes";
import { renderArticleBody } from "../markdown";
import { purgeArticlesForSubscription } from "../subscription-cleanup";
import { Hono } from "hono";

const app = new Hono<{
  Bindings: Env;
  Variables: { user: AccessUser | null };
}>();

app.get("/health", (c) => c.json({ ok: true, service: "teamread" }));

app.route("/setup", createSetupApp());
app.route("/cron", createCronApp());

app.use("*", authMiddleware);

app.route("/settings", createSettingsApp());

app.get("/me", (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ user: null, authenticated: false });
  }
  return c.json({ user, authenticated: true });
});

app.get("/articles", async (c) => {
  const user = c.get("user");
  const { results } = await c.env.DB.prepare(
    `SELECT a.id, a.share_id, a.title, a.summary, a.published_at, a.source_url,
            s.title AS subscription_title, s.type AS subscription_type, s.id AS subscription_id,
            (SELECT COUNT(*) FROM article_upvotes u WHERE u.article_id = a.id) AS upvote_count,
            EXISTS(SELECT 1 FROM article_upvotes u WHERE u.article_id = a.id AND u.user_email = ?) AS upvoted,
            EXISTS(SELECT 1 FROM article_favorites f WHERE f.article_id = a.id AND f.user_email = ?) AS favorited
     FROM articles a
     LEFT JOIN subscriptions s ON s.id = a.subscription_id
     ORDER BY a.published_at DESC
     LIMIT 50`,
  )
    .bind(user?.email ?? "", user?.email ?? "")
    .all();

  return c.json({ articles: results ?? [] });
});

app.get("/articles/:shareId", async (c) => {
  const shareId = c.req.param("shareId");
  const user = c.get("user");

  const article = await c.env.DB.prepare(
    `SELECT a.*, s.title AS subscription_title, s.type AS subscription_type, s.id AS subscription_id,
            (SELECT COUNT(*) FROM article_upvotes u WHERE u.article_id = a.id) AS upvote_count,
            EXISTS(SELECT 1 FROM article_upvotes u WHERE u.article_id = a.id AND u.user_email = ?) AS upvoted,
            EXISTS(SELECT 1 FROM article_favorites f WHERE f.article_id = a.id AND f.user_email = ?) AS favorited,
            EXISTS(SELECT 1 FROM article_archives ar WHERE ar.article_id = a.id AND ar.archived_by = ?) AS archived
     FROM articles a
     LEFT JOIN subscriptions s ON s.id = a.subscription_id
     WHERE a.share_id = ?`,
  )
    .bind(user?.email ?? "", user?.email ?? "", user?.email ?? "", shareId)
    .first();

  if (!article) {
    return c.json({ error: "Article not found" }, 404);
  }

  return c.json({
    article: {
      ...article,
      body_html: renderArticleBody(
        article as {
          content_markdown?: string | null;
          content_html?: string | null;
          content_text?: string | null;
        },
      ),
    },
  });
});

app.post("/articles/:shareId/upvote", async (c) => {
  const user = requireUser(c);
  const shareId = c.req.param("shareId");

  const article = await c.env.DB.prepare(
    "SELECT id FROM articles WHERE share_id = ?",
  )
    .bind(shareId)
    .first<{ id: string }>();

  if (!article) return c.json({ error: "Not found" }, 404);

  const existing = await c.env.DB.prepare(
    "SELECT 1 FROM article_upvotes WHERE article_id = ? AND user_email = ?",
  )
    .bind(article.id, user.email)
    .first();

  if (existing) {
    await c.env.DB.prepare(
      "DELETE FROM article_upvotes WHERE article_id = ? AND user_email = ?",
    )
      .bind(article.id, user.email)
      .run();
  } else {
    await c.env.DB.prepare(
      "INSERT INTO article_upvotes (article_id, user_email) VALUES (?, ?)",
    )
      .bind(article.id, user.email)
      .run();
  }

  const count = await c.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM article_upvotes WHERE article_id = ?",
  )
    .bind(article.id)
    .first<{ n: number }>();

  return c.json({ upvoted: !existing, upvote_count: count?.n ?? 0 });
});

app.post("/articles/:shareId/favorite", async (c) => {
  const user = requireUser(c);
  const shareId = c.req.param("shareId");

  const article = await c.env.DB.prepare(
    "SELECT id FROM articles WHERE share_id = ?",
  )
    .bind(shareId)
    .first<{ id: string }>();

  if (!article) return c.json({ error: "Not found" }, 404);

  const existing = await c.env.DB.prepare(
    "SELECT 1 FROM article_favorites WHERE article_id = ? AND user_email = ?",
  )
    .bind(article.id, user.email)
    .first();

  if (existing) {
    await c.env.DB.prepare(
      "DELETE FROM article_favorites WHERE article_id = ? AND user_email = ?",
    )
      .bind(article.id, user.email)
      .run();
  } else {
    await c.env.DB.prepare(
      "INSERT INTO article_favorites (article_id, user_email) VALUES (?, ?)",
    )
      .bind(article.id, user.email)
      .run();
  }

  return c.json({ favorited: !existing });
});

app.post("/articles/:shareId/archive", async (c) => {
  const user = requireUser(c);
  const shareId = c.req.param("shareId");

  const article = await c.env.DB.prepare(
    "SELECT id FROM articles WHERE share_id = ?",
  )
    .bind(shareId)
    .first<{ id: string }>();

  if (!article) return c.json({ error: "Not found" }, 404);

  const existing = await c.env.DB.prepare(
    "SELECT 1 FROM article_archives WHERE article_id = ? AND archived_by = ?",
  )
    .bind(article.id, user.email)
    .first();

  if (existing) {
    await c.env.DB.prepare(
      "DELETE FROM article_archives WHERE article_id = ? AND archived_by = ?",
    )
      .bind(article.id, user.email)
      .run();
  } else {
    await c.env.DB.prepare(
      "INSERT INTO article_archives (article_id, archived_by) VALUES (?, ?)",
    )
      .bind(article.id, user.email)
      .run();
  }

  return c.json({ archived: !existing });
});

app.get("/favorites", async (c) => {
  const user = requireUser(c);

  const { results } = await c.env.DB.prepare(
    `SELECT a.id, a.share_id, a.title, a.summary, a.published_at
     FROM article_favorites f
     JOIN articles a ON a.id = f.article_id
     WHERE f.user_email = ?
     ORDER BY f.created_at DESC`,
  )
    .bind(user.email)
    .all();

  return c.json({ articles: results ?? [] });
});

app.get("/archives", async (c) => {
  const user = requireUser(c);

  const { results } = await c.env.DB.prepare(
    `SELECT a.id, a.share_id, a.title, a.summary, a.published_at
     FROM article_archives ar
     JOIN articles a ON a.id = ar.article_id
     WHERE ar.archived_by = ?
     ORDER BY ar.created_at DESC`,
  )
    .bind(user.email)
    .all();

  return c.json({ articles: results ?? [] });
});

app.get("/subscriptions", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT s.id, s.type, s.title, s.url, s.created_at, s.updated_at,
            ia.address AS inbox_address,
            (SELECT COUNT(*) FROM articles a WHERE a.subscription_id = s.id) AS article_count
     FROM subscriptions s
     LEFT JOIN inbox_addresses ia ON ia.subscription_id = s.id AND ia.deleted_at IS NULL
     WHERE s.deleted_at IS NULL
     ORDER BY s.created_at DESC`,
  ).all();

  return c.json({ subscriptions: results ?? [] });
});

app.get("/subscriptions/:id", async (c) => {
  const id = c.req.param("id");
  const sub = await c.env.DB.prepare(
    `SELECT s.*, ia.address AS inbox_address
     FROM subscriptions s
     LEFT JOIN inbox_addresses ia ON ia.subscription_id = s.id AND ia.deleted_at IS NULL
     WHERE s.id = ? AND s.deleted_at IS NULL`,
  )
    .bind(id)
    .first();

  if (!sub) return c.json({ error: "Not found" }, 404);
  return c.json({ subscription: sub });
});

app.get("/subscriptions/:id/articles", async (c) => {
  const id = c.req.param("id");
  const user = c.get("user");

  const { results } = await c.env.DB.prepare(
    `SELECT a.id, a.share_id, a.title, a.summary, a.published_at, a.source_url,
            (SELECT COUNT(*) FROM article_upvotes u WHERE u.article_id = a.id) AS upvote_count
     FROM articles a
     WHERE a.subscription_id = ?
     ORDER BY a.published_at DESC
     LIMIT 100`,
  )
    .bind(id)
    .all();

  return c.json({ articles: results ?? [], user: user?.email ?? null });
});

app.post("/subscriptions/rss", async (c) => {
  const body = await c.req.json<{ title: string; url: string }>();
  const user = getAccessUser(c.req.raw);
  const id = crypto.randomUUID();

  await c.env.DB.prepare(
    `INSERT INTO subscriptions (id, type, title, url, created_by)
     VALUES (?, 'rss', ?, ?, ?)`,
  )
    .bind(id, body.title, body.url, user?.email ?? "system")
    .run();

  return c.json({ id }, 201);
});

app.post("/subscriptions/:id/poll", async (c) => {
  const id = c.req.param("id");
  try {
    const result = await pollSingleFeed(c.env, id);
    return c.json(result);
  } catch {
    return c.json({ error: "Feed not found or not RSS" }, 404);
  }
});

app.post("/subscriptions/email", async (c) => {
  const body = await c.req.json<{ title: string }>();
  const user = getAccessUser(c.req.raw);
  const emailDomain = (
    await c.env.DB.prepare(
      "SELECT value FROM tenant_settings WHERE key = 'email_domain'",
    ).first<{ value: string }>()
  )?.value;

  if (!emailDomain) {
    return c.json({ error: "Email domain not configured" }, 400);
  }

  const subscriptionId = crypto.randomUUID();
  const token = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const address = `sub-${token}@${emailDomain}`;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO subscriptions (id, type, title, created_by)
       VALUES (?, 'email', ?, ?)`,
    ).bind(subscriptionId, body.title, user?.email ?? "system"),
    c.env.DB.prepare(
      `INSERT INTO inbox_addresses (id, subscription_id, address)
       VALUES (?, ?, ?)`,
    ).bind(crypto.randomUUID(), subscriptionId, address.toLowerCase()),
  ]);

  return c.json({ id: subscriptionId, address }, 201);
});

app.delete("/subscriptions/:id", async (c) => {
  const id = c.req.param("id");
  const now = new Date().toISOString();

  const purge = await purgeArticlesForSubscription(c.env.DB, id);

  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE inbox_addresses SET deleted_at = ? WHERE subscription_id = ?",
    ).bind(now, id),
    c.env.DB.prepare("UPDATE subscriptions SET deleted_at = ? WHERE id = ?").bind(
      now,
      id,
    ),
  ]);

  return c.json({ ok: true, ...purge });
});

app.onError((err, c) => {
  if (err.message === "UNAUTHORIZED") {
    return c.json({ error: "Unauthorized" }, 401);
  }
  console.error(err);
  return c.json({ error: "Internal error" }, 500);
});

export function createApiApp() {
  return app;
}
