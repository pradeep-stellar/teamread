import type { Env } from "./env";
import { generateShareId } from "./db";
import { ingestHtmlBody } from "./markdown";
import { parseRssItems } from "./rss-parse";

export async function pollRssFeeds(
  env: Env,
  options: { since?: string } = {},
): Promise<{ polled: number; ingested: number }> {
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
    ingested += await ingestRssFeed(env, feed.id, feed.url, options.since);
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

function isPublishedAfter(itemDate: string | undefined, since: string): boolean {
  if (!itemDate) return true;
  const itemMs = Date.parse(itemDate);
  const sinceMs = Date.parse(since);
  if (!Number.isFinite(itemMs) || !Number.isFinite(sinceMs)) return true;
  return itemMs > sinceMs;
}

async function ingestRssFeed(
  env: Env,
  subscriptionId: string,
  url: string,
  since?: string,
): Promise<number> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Teamread/0.1 RSS poller" },
  });
  if (!response.ok) return 0;

  const text = await response.text();
  const items = parseRssItems(text).slice(0, 20);
  let ingested = 0;

  for (const item of items) {
    if (since && !isPublishedAfter(item.pubDate, since)) {
      continue;
    }

    const dedupeKey = item.link ?? item.title;
    const htmlSource = item.contentHtml ?? item.description;
    const body = htmlSource ? ingestHtmlBody(htmlSource) : null;

    const existing = await env.DB.prepare(
      `SELECT id, content_markdown, content_html FROM articles
       WHERE subscription_id = ? AND (source_url = ? OR (source_url IS NULL AND title = ?))`,
    )
      .bind(subscriptionId, dedupeKey, item.title)
      .first<{
        id: string;
        content_markdown: string | null;
        content_html: string | null;
      }>();

    if (existing) {
      if (!existing.content_markdown && body?.contentMarkdown) {
        await env.DB.prepare(
          `UPDATE articles
           SET content_markdown = ?, content_text = ?, summary = ?, content_html = NULL
           WHERE id = ?`,
        )
          .bind(
            body.contentMarkdown,
            body.contentText,
            body.summary,
            existing.id,
          )
          .run();
      } else if (
        !existing.content_markdown &&
        !body?.contentMarkdown &&
        existing.content_html
      ) {
        const legacy = ingestHtmlBody(existing.content_html);
        if (legacy.contentMarkdown) {
          await env.DB.prepare(
            `UPDATE articles
             SET content_markdown = ?, content_text = ?, summary = ?, content_html = NULL
             WHERE id = ?`,
          )
            .bind(
              legacy.contentMarkdown,
              legacy.contentText,
              legacy.summary,
              existing.id,
            )
            .run();
        }
      }
      continue;
    }

    if (!body?.contentMarkdown && !item.contentText && !item.description) {
      continue;
    }

    const id = crypto.randomUUID();
    const shareId = generateShareId();

    await env.DB.prepare(
      `INSERT INTO articles (
         id, share_id, subscription_id, title, summary,
         content_markdown, content_text, source_url, published_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        shareId,
        subscriptionId,
        item.title,
        body?.summary ??
          item.contentText?.slice(0, 280) ??
          item.description?.slice(0, 280) ??
          null,
        body?.contentMarkdown ?? null,
        body?.contentText ?? item.contentText ?? item.description ?? null,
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
