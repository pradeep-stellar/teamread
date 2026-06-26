#!/usr/bin/env tsx
/**
 * Seed production D1 with tenant settings (skip web setup wizard).
 * Usage: npm run remote:complete-setup
 *
 * Override defaults via env:
 *   TEAMREAD_ORG, TEAMREAD_HOSTNAME, TEAMREAD_EMAIL_DOMAIN,
 *   TEAMREAD_ACCESS_TEAM, TEAMREAD_ADMIN_EMAIL, TEAMREAD_DEMO_RSS
 */

import { execSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const sqlFile = resolve(ROOT, ".remote-setup.sql");

const org = process.env.TEAMREAD_ORG ?? "Stellar";
const hostname =
  process.env.TEAMREAD_HOSTNAME ?? "teamread.stellarai.workers.dev";
const emailDomain = process.env.TEAMREAD_EMAIL_DOMAIN ?? "";
const accessTeam =
  process.env.TEAMREAD_ACCESS_TEAM ?? "stellar-ai.cloudflareaccess.com";
const adminEmail =
  process.env.TEAMREAD_ADMIN_EMAIL ?? "cloudflare@getstellar.ai";
const demoRss =
  process.env.TEAMREAD_DEMO_RSS ?? "https://hnrss.org/frontpage";

const feedId = crypto.randomUUID();

function esc(s: string): string {
  return s.replace(/'/g, "''");
}

const settings: [string, string][] = [
  ["org_name", org],
  ["timezone", "UTC"],
  ["app_hostname", hostname],
  ["access_team_name", accessTeam],
  ["admin_email", adminEmail],
  ["rss_refresh_minutes", "15"],
  ["setup_complete", "true"],
];

if (emailDomain) {
  settings.push(["email_domain", emailDomain]);
}

const sql = `
INSERT INTO users (email, display_name, is_admin)
VALUES ('${esc(adminEmail)}', 'Admin', 1)
ON CONFLICT(email) DO UPDATE SET is_admin = 1, display_name = 'Admin';

${settings
  .map(
    ([key, value]) =>
      `INSERT INTO tenant_settings (key, value, updated_at) VALUES ('${esc(key)}', '${esc(value)}', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now');`,
  )
  .join("\n")}

INSERT INTO subscriptions (id, type, title, url, created_by)
SELECT '${feedId}', 'rss', 'Hacker News', '${esc(demoRss)}', '${esc(adminEmail)}'
WHERE NOT EXISTS (SELECT 1 FROM subscriptions WHERE url = '${esc(demoRss)}' AND deleted_at IS NULL);
`;

console.log("Seeding remote D1 for production...\n");
console.log(`  org:       ${org}`);
console.log(`  hostname:  ${hostname}`);
console.log(`  admin:     ${adminEmail}`);
console.log(`  email:     ${emailDomain || "(not set — configure in Settings)"}`);
console.log("");

writeFileSync(sqlFile, sql);
try {
  execSync(`wrangler d1 execute DB --remote --file=${sqlFile}`, {
    cwd: ROOT,
    stdio: "inherit",
  });
} finally {
  unlinkSync(sqlFile);
}

console.log(`
Done. Visit: https://${hostname}/
Log in through Cloudflare Access, then add subscriptions or poll the demo RSS feed.
`);
