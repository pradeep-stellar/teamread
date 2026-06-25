# Email Routing Setup

Teamread uses one **catch-all** Email Routing rule per email domain. Individual subscription addresses (e.g. `sub-abc123@mail.yourcompany.com`) are managed in D1 — no per-address Cloudflare rules needed.

## Prerequisites

- Domain uses **Cloudflare DNS** (required for Email Routing)
- Email domain entered in setup wizard (e.g. `mail.yourcompany.com`)

## Enable Email Routing

### CLI

```bash
wrangler email routing enable mail.yourcompany.com
```

### Dashboard

1. Compute & AI → Email Service → Email Routing  
2. Select your domain → **Onboard Domain**  
3. Confirm MX and SPF records are added

## Catch-all rule

Route all inbound mail on the email domain to the Teamread Worker:

### Dashboard

1. Email Routing → Routing Rules  
2. Enable **Catch-all rule** → Action: **Send to a Worker**  
3. Select Worker: **teamread**  
4. Save

### CLI

```bash
wrangler email routing rules create \
  --pattern "*@mail.yourcompany.com" \
  --action worker \
  --worker teamread
```

(Use catch-all in dashboard if CLI pattern differs for your account.)

## How addresses work

1. User creates an email subscription in Teamread UI.  
2. App generates `sub-{token}@mail.yourcompany.com` and stores it in D1.  
3. User gives that address to a newsletter publisher (confirmations and issues arrive there).  
4. Worker's `email()` handler looks up the address in D1, parses the message, and creates an article.  
5. User can **delete** the subscription — future mail to that address is rejected.

## Test inbox

1. Create an email subscription in Teamread.  
2. Send a test email to the generated address from an external mailbox.  
3. Confirm the message appears under the subscription and on the front page.

## Limits

- [Email Routing limits](https://developers.cloudflare.com/email-service/platform/limits/): 200 routing rules per domain (catch-all uses one rule).  
- Inbound message size: 25 MiB.

## References

- [Route emails](https://developers.cloudflare.com/email-service/get-started/route-emails/)
- [Catch-all rule](https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/#catch-all-rule)
