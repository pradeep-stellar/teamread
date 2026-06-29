export type SubscriptionPurgeResult = {
  articles_deleted: number;
  articles_kept: number;
};

export async function purgeArticlesForSubscription(
  db: D1Database,
  subscriptionId: string,
): Promise<SubscriptionPurgeResult> {
  const { results: doomed } = await db
    .prepare(
      `SELECT a.id
       FROM articles a
       WHERE a.subscription_id = ?
         AND NOT EXISTS (
           SELECT 1 FROM article_favorites f WHERE f.article_id = a.id
         )
         AND NOT EXISTS (
           SELECT 1 FROM article_archives ar WHERE ar.article_id = a.id
         )`,
    )
    .bind(subscriptionId)
    .all<{ id: string }>();

  const ids = (doomed ?? []).map((row) => row.id);

  if (ids.length > 0) {
    const placeholders = ids.map(() => "?").join(", ");
    await db.batch([
      db
        .prepare(
          `DELETE FROM article_upvotes WHERE article_id IN (${placeholders})`,
        )
        .bind(...ids),
      db.prepare(`DELETE FROM articles WHERE id IN (${placeholders})`).bind(...ids),
    ]);
  }

  await db
    .prepare(
      `DELETE FROM inbox_messages
       WHERE subscription_id = ?
         AND NOT EXISTS (
           SELECT 1 FROM articles a WHERE a.inbox_message_id = inbox_messages.id
         )`,
    )
    .bind(subscriptionId)
    .run();

  const kept = await db
    .prepare("SELECT COUNT(*) AS n FROM articles WHERE subscription_id = ?")
    .bind(subscriptionId)
    .first<{ n: number }>();

  return {
    articles_deleted: ids.length,
    articles_kept: kept?.n ?? 0,
  };
}