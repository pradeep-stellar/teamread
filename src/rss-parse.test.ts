import { describe, expect, it } from "vitest";
import { parseRssItems, stripHtml } from "./rss-parse";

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

  it("parses content:encoded as HTML body", () => {
    const xml = `<rss><channel><item>
      <title>Full post</title>
      <description>Snippet</description>
      <content:encoded><![CDATA[<p>Full <strong>HTML</strong> body</p>]]></content:encoded>
    </item></channel></rss>`;

    const items = parseRssItems(xml);
    expect(items[0].contentHtml).toBe("<p>Full <strong>HTML</strong> body</p>");
    expect(items[0].contentText).toBe("Full HTML body");
  });

  it("uses HTML description when no content:encoded", () => {
    const xml = `<rss><channel><item>
      <title>Post</title>
      <description><![CDATA[<p>HTML description</p>]]></description>
    </item></channel></rss>`;

    const items = parseRssItems(xml);
    expect(items[0].contentHtml).toBe("<p>HTML description</p>");
  });

  it("parses Atom entries with HTML content", () => {
    const xml = `<?xml version="1.0"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>Atom Title</title>
          <link href="https://example.com/atom"/>
          <summary>Atom summary</summary>
          <content type="html"><![CDATA[<p>Atom HTML</p>]]></content>
          <published>2024-06-01T12:00:00Z</published>
        </entry>
      </feed>`;

    const items = parseRssItems(xml);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Atom Title");
    expect(items[0].link).toBe("https://example.com/atom");
    expect(items[0].contentHtml).toBe("<p>Atom HTML</p>");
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

describe("stripHtml", () => {
  it("removes tags and collapses whitespace", () => {
    expect(stripHtml("<p>Hello <em>world</em></p>")).toBe("Hello world");
  });
});
