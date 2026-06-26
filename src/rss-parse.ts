export type RssItem = {
  title: string;
  link?: string;
  description?: string;
  contentHtml?: string;
  contentText?: string;
  pubDate?: string;
};

export function parseRssItems(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    items.push(normalizeItem({
      title: extractTag(block, "title") ?? "Untitled",
      link: extractTag(block, "link"),
      description: extractTag(block, "description"),
      contentHtml:
        extractTag(block, "content:encoded") ??
        extractNamespacedTag(block, "encoded", "content"),
      pubDate: extractTag(block, "pubDate") ?? extractTag(block, "pubdate"),
    }));
  }

  if (items.length === 0) {
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
    while ((match = entryRegex.exec(xml)) !== null) {
      const block = match[1];
      items.push(normalizeItem({
        title: extractTag(block, "title") ?? "Untitled",
        link: extractLinkHref(block),
        description: extractTag(block, "summary"),
        contentHtml:
          extractAtomContent(block, "html") ??
          extractAtomContent(block, "xhtml") ??
          extractTag(block, "content"),
        contentText: extractAtomContent(block, "text"),
        pubDate: extractTag(block, "published") ?? extractTag(block, "updated"),
      }));
    }
  }

  return items;
}

function normalizeItem(item: {
  title: string;
  link?: string;
  description?: string;
  contentHtml?: string;
  contentText?: string;
  pubDate?: string;
}): RssItem {
  const html =
    item.contentHtml ??
    (item.description && containsHtml(item.description)
      ? item.description
      : undefined);

  const text =
    item.contentText ??
    (html ? stripHtml(html) : item.description) ??
    undefined;

  return {
    title: item.title,
    link: item.link,
    description: text,
    contentHtml: html,
    contentText: text,
    pubDate: item.pubDate,
  };
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsHtml(value: string): boolean {
  return /<[a-z][\s\S]*>/i.test(value);
}

function extractTag(block: string, tag: string): string | undefined {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i");
  const m = block.match(re);
  if (!m) return undefined;
  return decodeXml(m[1].trim());
}

function extractNamespacedTag(
  block: string,
  localName: string,
  prefix: string,
): string | undefined {
  const re = new RegExp(
    `<${prefix}:${localName}[^>]*>([\\s\\S]*?)<\\/${prefix}:${localName}>`,
    "i",
  );
  const m = block.match(re);
  if (!m) return undefined;
  return decodeXml(m[1].trim());
}

function extractAtomContent(block: string, type: string): string | undefined {
  const re = new RegExp(
    `<content[^>]*type=["']${type}["'][^>]*>([\\s\\S]*?)<\\/content>`,
    "i",
  );
  const m = block.match(re);
  if (!m) return undefined;
  return decodeXml(m[1].trim());
}

function extractLinkHref(block: string): string | undefined {
  const m = block.match(/<link[^>]+href=["']([^"']+)["']/i);
  return m?.[1];
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
