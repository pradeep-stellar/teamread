# Zero Trust SSO Setup

Teamread uses Cloudflare Zero Trust (Access) for team SSO. Configure this after deploying and before marking setup complete.

## Steps

1. **Open Zero Trust dashboard**  
   Go to [Cloudflare Zero Trust](https://one.dash.cloudflare.com/) and create or select your team.

2. **Add an identity provider**  
   Zero Trust → Integrations → Identity providers  
   Add Google Workspace, Okta, Azure AD, or One-time PIN for testing.

3. **Create an Access application**  
   Zero Trust → Access controls → Applications → Add an application → Self-hosted  
   - **Application name**: Teamread  
   - **Session duration**: as needed  
   - **Application domain**: `news.yourcompany.com` (match your setup wizard hostname)  
   - **Path**: leave blank or `/*`

4. **Add an allow policy**  
   Include → Emails ending in `@yourcompany.com` (or your IdP group).

5. **Enable JWT for the Worker**  
   In the application settings, ensure the Worker receives identity headers.  
   Teamread reads `Cf-Access-Jwt-Assertion` to identify users for favorites, upvotes, and subscription ownership.

6. **Optional: Managed OAuth**  
   For API clients, enable Managed OAuth under Advanced settings.

## Verification

After Access is live:

1. Visit your app hostname — you should be redirected to SSO login.
2. Confirm the admin email in the setup wizard matches your logged-in identity.
3. API routes under `/api/*` return 401 without a valid Access session in production.

## Local development

Access JWT is not present locally. Set `ENVIRONMENT` to `development` in `.dev.vars` or wrangler vars to allow unauthenticated API access during dev.

## References

- [Cloudflare Access applications](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/)
- [Identity providers](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/)
