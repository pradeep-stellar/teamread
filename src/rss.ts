import type { Env } from "./env";
import { generateShareId } from "./db";
import { parseRssItems } from "./rss-parse";

export async function pollRssFeeds(env: Env): Promise<{ polled: number; ingested: number }> {
  const complete = await env.DB.prepare(
    "SELECT value FROM tenant_settings WHERE key = 'setup_complete'",
  ).first<{ value: string }>();

  if (complete?.value !== "true") return { polled: 0, ingested: 0 };

  const { results: feeds } = await env.DB.prepare(
    `SELECT id, title, url FROM subscriptions
     WHERE type = 'rss' AND deleted_at IS NULL AND url IS NOT NULL`,
  ).all<{ id: string; title: string; url: string }>();

  let ingested = 0;
  for (const feed of feeds ?? []) {
    ingested += await ingestRssFeed(env, feed.id, feed.url);
  }

  return { polled: feeds?.length ?? 0, ingested };
}

export async function pollSingleFeed(
  env: Env,
  subscriptionId: string,
): Promise<{ ingested: number }> {
  const feed = await env.DB.prepare(
    `SELECT id, url FROM subscriptions
     WHERE id = ? AND type = 'rss' AND deleted_at IS NULL`,
  )
    .bind(subscriptionId)
    .first<{ id: string; url: string }>();

  if (!feed?.url) {
    throw new Error("Feed not found");
  }

  const ingested = await ingestRssFeed(env, feed.id, feed.url);
  return { ingested };
}

async function ingestRssFeed(
  env: Env,
  subscriptionId: string,
  url: string,
): Promise<number> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Teamread/0.1 RSS poller" },
  });
  if (!response.ok) return 0;

  const text = await response.text();
  const items = parseRssItems(text).slice(0, 20);
  let ingested = 0;

  for (const item of items) {
    const dedupeKey = item.link ?? item.title;
    const existing = await env.DB.prepare(
      "SELECT id FROM articles WHERE subscription_id = ? AND (source_url = ? OR (source_url IS NULL AND title = ?))",
    )
      .bind(subscriptionId, dedupeKey, item.title)
      .first();

    if (existing) continue;

    const id = crypto.randomUUID();
    const shareId = generateShareId();

    await env.DB.prepare(
      `INSERT INTO articles (id, share_id, subscription_id, title, summary, content_text, source_url, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        shareId,
        subscriptionId,
        item.title,
        item.description?.slice(0, 280) ?? null,
        item.description ?? null,
        item.link ?? null,
        item.pubDate ?? new Date().toISOString(),
      )
      .run();
    ingested++;
  }

  await env.DB.prepare(
    "UPDATE subscriptions SET updated_at = datetime('now') WHERE id = ?",
  )
    .bind(subscriptionId)
    .run();

  return ingested;
}
