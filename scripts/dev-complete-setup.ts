#!/usr/bin/env tsx
/**
 * Mark local setup complete with dev defaults so you can skip the wizard.
 * Usage: npm run dev:complete-setup
 */

import { execSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const sqlFile = resolve(ROOT, ".dev-setup.sql");

const sql = `
INSERT INTO users (email, display_name, is_admin) VALUES ('dev@localhost', 'Dev User', 1)
ON CONFLICT(email) DO UPDATE SET is_admin = 1;

INSERT INTO tenant_settings (key, value, updated_at) VALUES ('org_name', 'Dev Team', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('timezone', 'UTC', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('app_hostname', 'localhost:5173', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('email_domain', 'mail.localhost', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('access_team_name', 'dev.local', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('admin_email', 'dev@localhost', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('setup_complete', 'true', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO tenant_settings (key, value, updated_at) VALUES ('rss_refresh_minutes', '15', datetime('now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
`;

console.log("Completing local setup with dev defaults...\n");

writeFileSync(sqlFile, sql);
try {
  execSync(`wrangler d1 execute DB --local --file=${sqlFile}`, {
    cwd: ROOT,
    stdio: "inherit",
  });
} finally {
  unlinkSync(sqlFile);
}

console.log(`
Done. Run: npm run dev
Open:   http://localhost:5173/
`);
