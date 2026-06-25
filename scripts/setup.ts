#!/usr/bin/env tsx
/**
 * CLI bootstrap for Teamread on Cloudflare.
 * Verifies auth, creates D1/R2 if needed, applies local migrations.
 */

import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const WRANGLER = resolve(ROOT, "wrangler.jsonc");

function run(cmd: string, opts?: { cwd?: string; silent?: boolean }) {
  console.log(`\n→ ${cmd}`);
  return execSync(cmd, {
    cwd: opts?.cwd ?? ROOT,
    stdio: opts?.silent ? "pipe" : "inherit",
    encoding: "utf-8",
  });
}

function runCapture(cmd: string): string {
  return run(cmd, { silent: true }) as string;
}

function main() {
  console.log("Teamread setup\n");

  try {
    runCapture("wrangler whoami");
  } catch {
    console.error("Not logged in. Run: wrangler login");
    process.exit(1);
  }

  if (!existsSync(resolve(ROOT, ".dev.vars"))) {
    console.log("Creating .dev.vars from .dev.vars.example");
    run("cp .dev.vars.example .dev.vars");
    console.log("Edit .dev.vars and set SETUP_TOKEN before deploying.");
  }

  let d1List: string;
  try {
    d1List = runCapture("wrangler d1 list");
  } catch {
    d1List = "";
  }

  if (!d1List.includes("teamread-db")) {
    console.log("Creating D1 database teamread-db");
    const out = runCapture("wrangler d1 create teamread-db");
    const idMatch = out.match(/database_id = "([^"]+)"/);
    if (idMatch) {
      updateWranglerDatabaseId(idMatch[1]);
    }
  } else {
    console.log("D1 database teamread-db already exists");
  }

  let r2List: string;
  try {
    r2List = runCapture("wrangler r2 bucket list");
  } catch {
    r2List = "";
  }

  if (!r2List.includes("teamread-assets")) {
    console.log("Creating R2 bucket teamread-assets");
    run("wrangler r2 bucket create teamread-assets");
  } else {
    console.log("R2 bucket teamread-assets already exists");
  }

  console.log("\nApplying local D1 migrations");
  run("wrangler d1 migrations apply DB --local");

  console.log(`
Setup complete. Next steps:

  1. pnpm dev                          # local development
  2. pnpm deploy                       # deploy + remote migrations
  3. Open /setup?token=YOUR_SETUP_TOKEN after deploy
  4. Configure custom domain, Email Routing, Zero Trust (see docs/INSTALL.md)

Email routing (after setup wizard step 3):
  wrangler email routing enable mail.yourcompany.com
  # Enable catch-all → Send to Worker "teamread"
`);
}

function updateWranglerDatabaseId(id: string) {
  const content = readFileSync(WRANGLER, "utf-8");
  const updated = content.replace(
    /"database_id":\s*"[^"]+"/,
    `"database_id": "${id}"`,
  );
  writeFileSync(WRANGLER, updated);
  console.log(`Updated wrangler.jsonc database_id → ${id}`);
}

main();
