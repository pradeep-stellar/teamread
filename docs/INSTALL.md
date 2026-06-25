# Teamread Installation

Teamread is a self-hosted team news aggregator on Cloudflare. Each team deploys one instance on their Cloudflare account.

## Prerequisites

- Cloudflare account with Workers Paid plan (recommended for Email Sending and higher limits)
- Domain on Cloudflare DNS (for app hostname and email routing)
- Node.js 18+ and npm/pnpm

## Path A: Deploy to Cloudflare (recommended)

1. Click **Deploy to Cloudflare** in the README (after the repo is public).
2. Cloudflare clones the repo, provisions D1 + R2 + cron, and deploys the Worker.
3. Set the `SETUP_TOKEN` secret when prompted (generate with `openssl rand -hex 32`).
4. Open `https://<your-worker>.workers.dev/setup?token=<SETUP_TOKEN>`.
5. Complete the setup wizard (org, hostname, email domain, Zero Trust, admin).
6. Follow inline checklists for [Email Routing](setup/email-routing.md) and [Zero Trust](setup/zero-trust.md).

## Path B: CLI bootstrap

```bash
git clone <repo-url> teamread && cd teamread
pnpm install
pnpm run setup                # creates D1/R2, local migrations, .dev.vars
pnpm run dev:complete-setup   # optional: skip wizard with dev defaults
pnpm dev                      # local dev server
pnpm deploy                   # migrations + deploy to Cloudflare
```

After deploy, visit `/setup?token=YOUR_SETUP_TOKEN`.

## Path C: Terraform (optional)

See `infra/terraform/README.md` for IaC-based Zero Trust and DNS setup. Terraform is optional; the in-app wizard covers manual configuration.

## Post-install configuration

| Step | Action |
|------|--------|
| Custom domain | Workers & Pages → teamread → Settings → Domains & Routes |
| Email Routing | Catch-all on email domain → Worker `teamread` |
| Zero Trust | Access application for `https://<app-hostname>/*` |
| RSS polling | Automatic via cron (hourly) after setup complete |

## Health checks

- `GET /api/health` — Worker alive
- `GET /api/setup/status?token=…` — setup progress (before complete)
- `GET /api/setup/checks?token=…` — validation hints

## Secrets

| Secret | Purpose |
|--------|---------|
| `SETUP_TOKEN` | Protects `/setup` until Zero Trust is configured |

Copy `.dev.vars.example` to `.dev.vars` for local development.

## Troubleshooting

- **503 Setup not complete**: Finish `/setup` wizard.
- **403 Invalid setup token**: Append `?token=` matching `SETUP_TOKEN` secret.
- **Email not arriving**: Verify catch-all rule and MX records on email domain.
- **401 on API**: Configure Zero Trust Access and ensure JWT headers reach the Worker.
