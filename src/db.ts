import type { Env, TenantKey, TenantSettings } from "./env";

export async function getSetting(
  db: D1Database,
  key: TenantKey,
): Promise<string | null> {
  const row = await db
    .prepare("SELECT value FROM tenant_settings WHERE key = ?")
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

export async function getAllSettings(db: D1Database): Promise<TenantSettings> {
  const { results } = await db
    .prepare("SELECT key, value FROM tenant_settings")
    .all<{ key: string; value: string }>();

  const settings: TenantSettings = {};
  for (const row of results ?? []) {
    (settings as Record<string, string>)[row.key] = row.value;
  }
  return settings;
}

export async function setSetting(
  db: D1Database,
  key: TenantKey,
  value: string,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO tenant_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    )
    .bind(key, value)
    .run();
}

export async function isSetupComplete(db: D1Database): Promise<boolean> {
  const value = await getSetting(db, "setup_complete");
  return value === "true";
}

export function generateId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}_${hex}`;
}

export function generateShareId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export async function ensureAdminUser(
  db: D1Database,
  email: string,
  displayName?: string,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO users (email, display_name, is_admin)
       VALUES (?, ?, 1)
       ON CONFLICT(email) DO UPDATE SET is_admin = 1, display_name = COALESCE(excluded.display_name, users.display_name)`,
    )
    .bind(email, displayName ?? email)
    .run();
}

export type AccessUser = {
  email: string;
  name?: string;
};

export function getAccessUser(request: Request): AccessUser | null {
  const jwt = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!jwt) return null;

  try {
    const payload = JSON.parse(atob(jwt.split(".")[1] ?? ""));
    const email = payload.email as string | undefined;
    if (!email) return null;
    return { email, name: payload.name as string | undefined };
  } catch {
    return null;
  }
}

export function requireSetupToken(request: Request, env: Env): boolean {
  const token = env.SETUP_TOKEN;
  if (!token) return true;

  const url = new URL(request.url);
  const queryToken = url.searchParams.get("token");
  const authHeader = request.headers.get("Authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  return queryToken === token || bearerToken === token;
}
