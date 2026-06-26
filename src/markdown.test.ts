import { describe, expect, it } from "vitest";
import {
  htmlToMarkdown,
  ingestHtmlBody,
  markdownToHtml,
  markdownToPlainText,
  renderArticleBody,
} from "./markdown";

describe("htmlToMarkdown", () => {
  it("converts HTML to markdown", () => {
    const md = htmlToMarkdown("<p>Hello <strong>world</strong></p>");
    expect(md).toContain("Hello");
    expect(md).toContain("**world**");
  });

  it("strips script tags", () => {
    const md = htmlToMarkdown(
      '<p>Safe</p><script>alert("xss")</script><p>More</p>',
    );
    expect(md).not.toContain("script");
    expect(md).not.toContain("alert");
    expect(md).toContain("Safe");
    expect(md).toContain("More");
  });

  it("strips event handlers from links", () => {
    const md = htmlToMarkdown(
      '<a href="https://example.com" onclick="evil()">link</a>',
    );
    expect(md).toContain("[link](https://example.com)");
    expect(md).not.toContain("onclick");
  });
});

describe("markdownToHtml", () => {
  it("renders markdown to safe HTML", () => {
    const html = markdownToHtml("## Title\n\nParagraph with **bold**.");
    expect(html).toContain("<h2>");
    expect(html).toContain("<strong>bold</strong>");
  });

  it("does not render raw script in markdown", () => {
    const html = markdownToHtml('Hello<script>alert(1)</script>');
    expect(html).not.toContain("<script");
  });
});

describe("ingestHtmlBody", () => {
  it("returns markdown, plain text, and summary", () => {
    const result = ingestHtmlBody(
      "<h1>Headline</h1><p>First paragraph with enough text for a summary field.</p>",
    );
    expect(result.contentMarkdown).toBeTruthy();
    expect(result.contentText).toContain("Headline");
    expect(result.summary).toBeTruthy();
  });
});

describe("renderArticleBody", () => {
  it("prefers markdown over legacy html", () => {
    const html = renderArticleBody({
      content_markdown: "**From markdown**",
      content_html: "<p>legacy</p>",
    });
    expect(html).toContain("<strong>From markdown</strong>");
    expect(html).not.toContain("legacy");
  });
});

describe("markdownToPlainText", () => {
  it("strips markdown syntax", () => {
    expect(markdownToPlainText("[link](https://x.com) and **bold**")).toBe(
      "link and bold",
    );
  });
});
