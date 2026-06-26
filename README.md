# Teamread

Team news aggregator for teams — RSS and email newsletters on Cloudflare.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/pradeep-stellar/teamread)

## Features

- RSS feed subscriptions with scheduled polling
- Per-subscription email inbox addresses (Cloudflare Email Routing)
- Web UI to read articles (global feed + per-subscription)
- Zero Trust SSO authentication
- Self-hosted: one Cloudflare account per team

## Quick start

### Deploy to Cloudflare

1. Click the button above (update repo URL when published).
2. Set `SETUP_TOKEN` during deploy (`openssl rand -hex 32`).
3. Open `/setup?token=YOUR_TOKEN` on your Worker URL.
4. Complete the setup wizard.

See [docs/INSTALL.md](docs/INSTALL.md) for all install paths and [docs/DEPLOY.md](docs/DEPLOY.md) for first-time Cloudflare deployment.

### Local development

```bash
pnpm install
cp .dev.vars.example .dev.vars
pnpm run setup              # create D1/R2, local migrations
pnpm run dev:complete-setup   # skip wizard with dev defaults
pnpm dev
```

Open http://localhost:5173/

Or use the Makefile:

```bash
make local-deploy   # first-time local bootstrap + dev server
make run            # dev server only
make remote-deploy  # build + migrate + deploy to Cloudflare
make update-deps    # update npm dependencies
make help           # all targets
```

## Project structure

```
src/
  index.ts       Worker entry (HTTP, email, cron)
  api/           REST API (Hono)
  setup/         Post-deploy setup wizard API
  email.ts       Inbound email → articles
  cron.ts        RSS poller
  ui/            React SPA
migrations/      D1 schema
scripts/setup.ts CLI bootstrap
docs/            Install and configuration guides
```

## Configuration

| Resource | Purpose |
|----------|---------|
| D1 (`DB`) | Articles, subscriptions, settings |
| R2 (`BUCKET`) | PDF/assets (future) |
| Email (`EMAIL`) | Outbound mail |
| Cron | Hourly RSS poll |

## Documentation

- [Installation](docs/INSTALL.md)
- [First deployment](docs/DEPLOY.md)
- [Zero Trust setup](docs/setup/zero-trust.md)
- [Email routing setup](docs/setup/email-routing.md)

## Development

```bash
npm run typecheck
npm test
npm run build
```

## License

MIT
