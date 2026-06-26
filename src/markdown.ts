import type { IOptions } from "sanitize-html";
import sanitizeHtml from "sanitize-html";
import TurndownService from "turndown";
import { marked } from "marked";

const SANITIZE_OPTIONS: IOptions = {
  allowedTags: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "hr",
    "blockquote",
    "pre",
    "code",
    "ul",
    "ol",
    "li",
    "strong",
    "em",
    "b",
    "i",
    "u",
    "s",
    "del",
    "a",
    "img",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "figure",
    "figcaption",
    "span",
    "div",
    "sub",
    "sup",
  ],
  allowedAttributes: {
    a: ["href", "title", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
    code: ["class"],
    span: ["class"],
    div: ["class"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  transformTags: {
    a: (_tag, attribs) => ({
      tagName: "a",
      attribs: {
        ...attribs,
        rel: "noopener noreferrer nofollow",
        target: "_blank",
      },
    }),
  },
};

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  emDelimiter: "_",
});

turndown.addRule("dropScripts", {
  filter: ["script", "style", "iframe", "object", "embed", "form", "input"],
  replacement: () => "",
});

marked.setOptions({
  gfm: true,
  breaks: true,
});

export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, SANITIZE_OPTIONS);
}

/** Convert RSS/email HTML to safe Markdown for storage. */
export function htmlToMarkdown(html: string): string {
  const clean = sanitizeArticleHtml(html);
  if (!clean.trim()) return "";
  return turndown.turndown(clean).trim();
}

/** Render stored Markdown to safe HTML for display. */
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  const raw = marked.parse(markdown, { async: false }) as string;
  return sanitizeArticleHtml(raw);
}

/** Plain-text excerpt for summaries and search snippets. */
export function markdownToPlainText(markdown: string, maxLength = 280): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/!\[[^\]]*]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]+\)/g, "$1")
    .replace(/[#>*_~\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1)}…`;
}

export function ingestHtmlBody(html: string | undefined | null): {
  contentMarkdown: string | null;
  contentText: string | null;
  summary: string | null;
} {
  if (!html?.trim()) {
    return { contentMarkdown: null, contentText: null, summary: null };
  }

  const contentMarkdown = htmlToMarkdown(html);
  if (!contentMarkdown) {
    return { contentMarkdown: null, contentText: null, summary: null };
  }

  const contentText = markdownToPlainText(contentMarkdown, 10_000);
  const summary = markdownToPlainText(contentMarkdown, 280);

  return { contentMarkdown, contentText, summary };
}

export function renderArticleBody(article: {
  content_markdown?: string | null;
  content_html?: string | null;
  content_text?: string | null;
}): string {
  if (article.content_markdown) {
    return markdownToHtml(article.content_markdown);
  }
  if (article.content_html) {
    return sanitizeArticleHtml(article.content_html);
  }
  if (article.content_text) {
    return sanitizeArticleHtml(
      `<pre>${escapeHtml(article.content_text)}</pre>`,
    );
  }
  return "";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
