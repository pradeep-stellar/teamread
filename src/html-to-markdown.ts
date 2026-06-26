/** Lightweight HTML → Markdown for Workers (no Node DOM dependencies). */

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function inlineHtmlToMarkdown(html: string): string {
  let s = html;
  s = s.replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**");
  s = s.replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**");
  s = s.replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, "_$1_");
  s = s.replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, "_$1_");
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`");
  s = s.replace(
    /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    "[$2]($1)",
  );
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<[^>]+>/g, "");
  return decodeEntities(s).replace(/\s+/g, " ").trim();
}

function blockHtmlToMarkdown(html: string): string {
  let s = html;

  for (let level = 6; level >= 1; level -= 1) {
    const marks = "#".repeat(level);
    s = s.replace(
      new RegExp(`<h${level}[^>]*>([\\s\\S]*?)</h${level}>`, "gi"),
      (_, inner: string) => `${marks} ${inlineHtmlToMarkdown(inner)}\n\n`,
    );
  }

  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const lines = inlineHtmlToMarkdown(inner)
      .split("\n")
      .map((line) => (line ? `> ${line}` : ">"))
      .join("\n");
    return `${lines}\n\n`;
  });

  s = s.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_, code) => {
    return `\`\`\`\n${decodeEntities(code.trim())}\n\`\`\`\n\n`;
  });

  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, code) => {
    return `\`\`\`\n${decodeEntities(code.trim())}\n\`\`\`\n\n`;
  });

  s = s.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner) => {
    const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(
      (m) => `- ${inlineHtmlToMarkdown(m[1] ?? "")}`,
    );
    return `${items.join("\n")}\n\n`;
  });

  s = s.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner) => {
    let n = 0;
    const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(
      (m) => {
        n += 1;
        return `${n}. ${inlineHtmlToMarkdown(m[1] ?? "")}`;
      },
    );
    return `${items.join("\n")}\n\n`;
  });

  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => {
    const text = inlineHtmlToMarkdown(inner);
    return text ? `${text}\n\n` : "";
  });

  s = s.replace(/<hr\s*\/?>/gi, "\n---\n\n");
  s = s.replace(/<div[^>]*>([\s\S]*?)<\/div>/gi, (_, inner) => {
    const text = blockHtmlToMarkdown(inner);
    return text ? `${text}\n` : "";
  });

  s = s.replace(/<[^>]+>/g, "");
  return decodeEntities(s).trim();
}

export function convertHtmlToMarkdown(html: string): string {
  if (!html.trim()) return "";

  const hasBlockTags =
    /<(?:p|h[1-6]|ul|ol|li|blockquote|pre|div|table|hr)\b/i.test(html);
  if (!hasBlockTags) {
    return inlineHtmlToMarkdown(html);
  }

  return blockHtmlToMarkdown(html).replace(/\n{3,}/g, "\n\n").trim();
}
