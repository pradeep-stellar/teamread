-- Teamread initial schema

CREATE TABLE tenant_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('rss', 'email')),
  title TEXT NOT NULL,
  url TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE inbox_addresses (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL UNIQUE REFERENCES subscriptions(id),
  address TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE INDEX idx_inbox_addresses_address ON inbox_addresses(address);
CREATE INDEX idx_inbox_addresses_active ON inbox_addresses(address) WHERE deleted_at IS NULL;

CREATE TABLE inbox_messages (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id),
  from_address TEXT NOT NULL,
  subject TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  raw_size INTEGER
);

CREATE INDEX idx_inbox_messages_subscription ON inbox_messages(subscription_id, received_at DESC);

CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  share_id TEXT NOT NULL UNIQUE,
  subscription_id TEXT REFERENCES subscriptions(id),
  title TEXT NOT NULL,
  summary TEXT,
  content_html TEXT,
  content_text TEXT,
  source_url TEXT,
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  inbox_message_id TEXT REFERENCES inbox_messages(id)
);

CREATE INDEX idx_articles_published ON articles(published_at DESC);
CREATE INDEX idx_articles_subscription ON articles(subscription_id, published_at DESC);

CREATE TABLE users (
  email TEXT PRIMARY KEY,
  display_name TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE article_upvotes (
  article_id TEXT NOT NULL REFERENCES articles(id),
  user_email TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (article_id, user_email)
);

CREATE TABLE article_favorites (
  article_id TEXT NOT NULL REFERENCES articles(id),
  user_email TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (article_id, user_email)
);

CREATE TABLE article_archives (
  article_id TEXT NOT NULL REFERENCES articles(id),
  archived_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (article_id, archived_by)
);
