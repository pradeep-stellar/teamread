export type RssItem = {
  title: string;
  link?: string;
  description?: string;
  pubDate?: string;
};

export function parseRssItems(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    items.push({
      title: extractTag(block, "title") ?? "Untitled",
      link: extractTag(block, "link"),
      description: extractTag(block, "description"),
      pubDate: extractTag(block, "pubDate") ?? extractTag(block, "pubdate"),
    });
  }

  if (items.length === 0) {
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
    while ((match = entryRegex.exec(xml)) !== null) {
      const block = match[1];
      items.push({
        title: extractTag(block, "title") ?? "Untitled",
        link: extractLinkHref(block),
        description: extractTag(block, "summary") ?? extractTag(block, "content"),
        pubDate: extractTag(block, "published") ?? extractTag(block, "updated"),
      });
    }
  }

  return items;
}

function extractTag(block: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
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
