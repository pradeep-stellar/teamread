# First Cloudflare deployment

Step-by-step guide to deploy Teamread to your Cloudflare account for the first time.

## Prerequisites

- Cloudflare account ([sign up](https://dash.cloudflare.com/sign-up))
- Node.js 18+ and npm
- Domain on Cloudflare DNS (for custom hostname and email routing)
- Wrangler authenticated: `npx wrangler login`

## 1. Clone and install

```bash
git clone <your-repo-url> teamread
cd teamread
npm install
```

## 2. Provision resources

```bash
npm run setup
```

This creates:
- D1 database `teamread-db`
- R2 bucket `teamread-assets`
- Local D1 migrations
- `.dev.vars` from example

## 3. Set secrets

Generate a setup token:

```bash
openssl rand -hex 32
```

Set it locally and remotely:

```bash
# Local (.dev.vars)
echo "SETUP_TOKEN=<your-token>" >> .dev.vars

# Remote (production)
npx wrangler secret put SETUP_TOKEN
```

## 4. Deploy

```bash
npm run deploy
```

This runs `vite build`, applies D1 migrations to remote, and deploys the Worker.

Note the `*.workers.dev` URL from the deploy output.

## 5. Complete setup

**Option A — CLI (recommended when Access protects workers.dev):**

```bash
npm run remote:complete-setup
```

**Option B — Web wizard:**

```
https://<your-worker>.workers.dev/setup?token=<SETUP_TOKEN>
```

If Access blocks the hostname, log in through SSO first. See [access-protected-workers-dev.md](setup/access-protected-workers-dev.md).

Wizard steps:
1. Organization name
2. App hostname (custom domain or workers.dev URL)
3. Email domain (must be on Cloudflare DNS)
4. Zero Trust team label
5. Admin email
6. Finish (optional demo RSS feed)

## 6. Configure custom domain (optional)

1. Cloudflare dashboard → Workers & Pages → teamread → Settings → Domains & Routes
2. Add `news.yourcompany.com`
3. Update `app_hostname` in Settings UI or setup wizard

## 7. Enable Email Routing

See [email-routing.md](setup/email-routing.md):

```bash
npx wrangler email routing enable mail.yourcompany.com
```

Enable **catch-all** → Send to Worker **teamread**.

## 8. Configure Zero Trust Access

See [zero-trust.md](setup/zero-trust.md). Create an Access application for your app hostname before sharing with your team.

## 9. Verify

| Check | Command / action |
|-------|------------------|
| Health | `curl https://<host>/api/health` |
| Add RSS | Subscriptions UI → add feed → Poll now |
| Email inbox | Create email subscription → send test email to address |
| Share link | Open article → copy `/a/{shareId}` link |

## Deploy to Cloudflare button

After pushing to a public GitHub repo, update the button URL in `README.md`:

```markdown
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/YOUR_ORG/teamread)
```

The button auto-provisions D1, R2, and cron on first deploy.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `database_id` placeholder | Run `npm run setup` to create D1 and update `wrangler.jsonc` |
| 503 Setup not complete | Finish `/setup` wizard |
| 403 Invalid setup token | Match `?token=` to `SETUP_TOKEN` secret |
| Email not received | Verify catch-all rule and MX records |
| 401 on API | Configure Zero Trust Access |

## CI/CD

GitHub Actions runs typecheck, build, and tests on every push to `main`. For automatic deploys, add a Cloudflare Workers Builds integration or a deploy workflow with `CLOUDFLARE_API_TOKEN`.
