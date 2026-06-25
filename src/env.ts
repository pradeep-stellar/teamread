export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
  EMAIL: SendEmail;
  ASSETS: Fetcher;
  ENVIRONMENT: string;
  SETUP_TOKEN?: string;
}

export type TenantSettings = {
  setup_complete?: string;
  org_name?: string;
  timezone?: string;
  app_hostname?: string;
  email_domain?: string;
  access_team_name?: string;
  admin_email?: string;
  demo_rss_url?: string;
};

export const TENANT_KEYS = [
  "setup_complete",
  "org_name",
  "timezone",
  "app_hostname",
  "email_domain",
  "access_team_name",
  "admin_email",
  "demo_rss_url",
] as const;

export type TenantKey = (typeof TENANT_KEYS)[number];
