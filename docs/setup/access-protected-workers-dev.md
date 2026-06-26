# Setup when workers.dev is behind Cloudflare Access

Some Cloudflare accounts protect `*.workers.dev` with a default Access application. Teamread is designed for that — but the **first-time setup wizard** needs special handling.

## Recommended flow (your deployment)

If Access already covers your Worker hostname (e.g. `teamread.stellarai.workers.dev`):

### Option A — CLI seed (fastest)

Skip the web wizard and seed production D1:

```bash
npm run remote:complete-setup
```

Defaults target `teamread.stellarai.workers.dev`. Override with env vars:

```bash
TEAMREAD_HOSTNAME=news.yourcompany.com \
TEAMREAD_EMAIL_DOMAIN=mail.yourcompany.com \
TEAMREAD_ADMIN_EMAIL=you@company.com \
npm run remote:complete-setup
```

Then log in through Access and use the app.

### Option B — Web wizard

1. Log in through Access at your Worker URL.
2. Open `/setup?token=YOUR_SETUP_TOKEN` (from `.deploy-token` or `wrangler secret` store).
3. Complete all wizard steps.

Access runs **before** the Worker, so you must authenticate first — the setup token does not bypass Access.

## Access application checklist

After setup, confirm your Access app matches Teamread:

| Setting | Value |
|---------|-------|
| Application domain | `https://teamread.stellarai.workers.dev` or custom hostname |
| Path | `/*` |
| Policy | Allow your team emails / IdP groups |
| JWT headers | Enabled (`Cf-Access-Jwt-Assertion`) |

Teamread reads `Cf-Access-Jwt-Assertion` to identify users for favorites, upvotes, and subscriptions.

## Temporary bypass for initial setup (optional)

If you prefer the web wizard **without** SSO first:

1. Zero Trust → Access → Applications → your `workers.dev` app
2. Add a **Bypass** policy for path `/setup*` (or disable Access on this hostname temporarily)
3. Complete `/setup?token=…`
4. Remove bypass and enforce SSO

## Custom domain

When moving off `workers.dev`:

1. Workers & Pages → teamread → Domains & Routes → add custom domain
2. Update Access application to the new hostname
3. Update **Settings** in Teamread (or re-run `remote:complete-setup` with `TEAMREAD_HOSTNAME`)

## Email domain

Email subscriptions require a domain on Cloudflare DNS with Email Routing catch-all → Worker `teamread`. Set `TEAMREAD_EMAIL_DOMAIN` when running remote setup, or update in **Settings** after deploy.

See [email-routing.md](email-routing.md).
