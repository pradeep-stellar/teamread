import { describe, expect, it } from "vitest";
import { parseRssItems } from "./rss-parse";

describe("parseRssItems", () => {
  it("parses RSS 2.0 items", () => {
    const xml = `<?xml version="1.0"?>
      <rss><channel>
        <item>
          <title>Hello World</title>
          <link>https://example.com/1</link>
          <description>First post</description>
          <pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;

    const items = parseRssItems(xml);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Hello World");
    expect(items[0].link).toBe("https://example.com/1");
    expect(items[0].description).toBe("First post");
  });

  it("parses Atom entries", () => {
    const xml = `<?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>Atom Title</title>
          <link href="https://example.com/atom"/>
          <summary>Atom summary</summary>
          <published>2024-06-01T12:00:00Z</published>
        </entry>
      </feed>`;

    const items = parseRssItems(xml);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Atom Title");
    expect(items[0].link).toBe("https://example.com/atom");
  });

  it("decodes CDATA titles", () => {
    const xml = `<rss><channel><item>
      <title><![CDATA[Encoded & Title]]></title>
    </item></channel></rss>`;

    expect(parseRssItems(xml)[0].title).toBe("Encoded & Title");
  });

  it("returns empty array for invalid xml", () => {
    expect(parseRssItems("not xml")).toEqual([]);
  });
});
