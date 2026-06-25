# Optional Terraform for Teamread

This directory is reserved for teams that want Infrastructure-as-Code for:

- Zero Trust Access application and policies
- DNS records for app hostname
- Email Routing configuration (where supported by provider)

Teamread does **not** require Terraform for initial install. Use the in-app setup wizard and docs in `docs/setup/` for manual configuration.

When adding modules here, target the [Cloudflare Terraform provider](https://registry.terraform.io/providers/cloudflare/cloudflare/latest/docs) v5 resources:

- `cloudflare_zero_trust_access_application`
- `cloudflare_zero_trust_access_policy`
- `cloudflare_zero_trust_access_identity_provider`
- `cloudflare_dns_record`
- `cloudflare_email_routing_rule` (if available for your use case)

Example variables:

```hcl
variable "account_id" { type = string }
variable "zone_id"    { type = string }
variable "app_hostname" { type = string }  # news.example.com
variable "email_domain" { type = string }    # mail.example.com
```
