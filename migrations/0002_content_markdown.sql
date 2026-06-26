-- Store article body as sanitized Markdown (RSS and email)

ALTER TABLE articles ADD COLUMN content_markdown TEXT;
