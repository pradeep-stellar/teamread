import type { Env } from "./env";
import { getSetting, setSetting } from "./db";
import { pollRssFeeds } from "./rss";

export const DEFAULT_RSS_REFRESH_MINUTES = 15;
export const MIN_RSS_REFRESH_MINUTES = 5;
export const MAX_RSS_REFRESH_MINUTES = 24 * 60;

export type RssPollResult = {
  ran: boolean;
  skipped: boolean;
  reason?: string;
  refresh_minutes: number;
  last_polled_at: string | null;
  polled?: number;
  ingested?: number;
};

export async function getRssRefreshMinutes(db: D1Database): Promise<number> {
  const raw = await getSetting(db, "rss_refresh_minutes");
  if (!raw) return DEFAULT_RSS_REFRESH_MINUTES;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return DEFAULT_RSS_REFRESH_MINUTES;
  return clampRefreshMinutes(n);
}

export function clampRefreshMinutes(minutes: number): number {
  return Math.min(
    MAX_RSS_REFRESH_MINUTES,
    Math.max(MIN_RSS_REFRESH_MINUTES, Math.floor(minutes)),
  );
}

export async function isRssPollDue(
  db: D1Database,
  now = Date.now(),
): Promise<{ due: boolean; refreshMinutes: number; lastPolledAt: string | null }> {
  const refreshMinutes = await getRssRefreshMinutes(db);
  const lastPolledAt = await getSetting(db, "rss_last_polled_at");

  if (!lastPolledAt) {
    return { due: true, refreshMinutes, lastPolledAt: null };
  }

  const lastMs = Date.parse(lastPolledAt);
  if (!Number.isFinite(lastMs)) {
    return { due: true, refreshMinutes, lastPolledAt };
  }

  const elapsedMs = now - lastMs;
  const due = elapsedMs >= refreshMinutes * 60 * 1000;
  return { due, refreshMinutes, lastPolledAt };
}

export function verifyCronSecret(request: Request, env: Env): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return false;

  const auth = request.headers.get("Authorization");
  if (auth === `Bearer ${secret}`) return true;

  const header = request.headers.get("X-Cron-Secret");
  return header === secret;
}

/** Poll RSS feeds when the refresh window has elapsed. */
export async function runRssPollJob(
  env: Env,
  options: { force?: boolean } = {},
): Promise<RssPollResult> {
  const complete = await getSetting(env.DB, "setup_complete");
  if (complete !== "true") {
    return {
      ran: false,
      skipped: true,
      reason: "setup_not_complete",
      refresh_minutes: DEFAULT_RSS_REFRESH_MINUTES,
      last_polled_at: null,
    };
  }

  const { due, refreshMinutes, lastPolledAt } = await isRssPollDue(env.DB);

  if (!options.force && !due) {
    return {
      ran: false,
      skipped: true,
      reason: "refresh_window_not_elapsed",
      refresh_minutes: refreshMinutes,
      last_polled_at: lastPolledAt,
    };
  }

  const { polled, ingested } = await pollRssFeeds(env, {
    since: lastPolledAt ?? undefined,
  });

  const now = new Date().toISOString();
  await setSetting(env.DB, "rss_last_polled_at", now);

  return {
    ran: true,
    skipped: false,
    refresh_minutes: refreshMinutes,
    last_polled_at: now,
    polled,
    ingested,
  };
}

export async function ensureDefaultRssRefreshSettings(db: D1Database): Promise<void> {
  const current = await getSetting(db, "rss_refresh_minutes");
  if (!current) {
    await setSetting(
      db,
      "rss_refresh_minutes",
      String(DEFAULT_RSS_REFRESH_MINUTES),
    );
  }
}
