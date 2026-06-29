-- Normalize email casing (SSO identities are case-insensitive)

UPDATE tenant_settings
SET value = lower(value)
WHERE key = 'admin_email' AND value != lower(value);

UPDATE users
SET email = lower(email)
WHERE email != lower(email);

UPDATE article_upvotes
SET user_email = lower(user_email)
WHERE user_email != lower(user_email);

UPDATE article_favorites
SET user_email = lower(user_email)
WHERE user_email != lower(user_email);

UPDATE article_archives
SET archived_by = lower(archived_by)
WHERE archived_by != lower(archived_by);

UPDATE users
SET is_admin = 1
WHERE email = (SELECT value FROM tenant_settings WHERE key = 'admin_email');