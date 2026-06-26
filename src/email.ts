import PostalMime from "postal-mime";
import type { Env } from "./env";
import { generateId, generateShareId } from "./db";
import { ingestHtmlBody } from "./markdown";

type ForwardableEmailMessage = {
  from: string;
  to: string;
  headers: Headers;
  raw: ReadableStream<Uint8Array>;
  rawSize: number;
  setReject: (reason: string) => void;
};

export async function handleIncomingEmail(
  message: ForwardableEmailMessage,
  env: Env,
): Promise<void> {
  const toAddress = message.to.toLowerCase().trim();

  const inbox = await env.DB.prepare(
    `SELECT ia.subscription_id, ia.deleted_at, s.deleted_at AS sub_deleted
     FROM inbox_addresses ia
     JOIN subscriptions s ON s.id = ia.subscription_id
     WHERE ia.address = ?`,
  )
    .bind(toAddress)
    .first<{
      subscription_id: string;
      deleted_at: string | null;
      sub_deleted: string | null;
    }>();

  if (!inbox || inbox.deleted_at || inbox.sub_deleted) {
    message.setReject("Address not found or deactivated");
    return;
  }

  const rawBuffer = await new Response(message.raw).arrayBuffer();
  const parser = new PostalMime();
  const parsed = await parser.parse(rawBuffer);

  const messageId = generateId("msg");
  const articleId = generateId("art");
  const shareId = generateShareId();
  const subject = parsed.subject ?? "(no subject)";
  const publishedAt = parsed.date
    ? new Date(parsed.date).toISOString()
    : new Date().toISOString();

  const body = parsed.html
    ? ingestHtmlBody(parsed.html)
    : parsed.text
      ? {
          contentMarkdown: parsed.text,
          contentText: parsed.text,
          summary: parsed.text.slice(0, 280),
        }
      : { contentMarkdown: null, contentText: null, summary: null };

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO inbox_messages (id, subscription_id, from_address, subject, raw_size)
       VALUES (?, ?, ?, ?, ?)`,
    ).bind(
      messageId,
      inbox.subscription_id,
      message.from,
      subject,
      message.rawSize,
    ),
    env.DB.prepare(
      `INSERT INTO articles (
         id, share_id, subscription_id, title, summary,
         content_markdown, content_text, published_at, inbox_message_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      articleId,
      shareId,
      inbox.subscription_id,
      subject,
      body.summary,
      body.contentMarkdown,
      body.contentText,
      publishedAt,
      messageId,
    ),
  ]);
}
