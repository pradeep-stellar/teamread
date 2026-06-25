import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiUrl, fetchJson } from "./api";
import { Layout } from "./Layout";

type Article = {
  id: string;
  share_id: string;
  title: string;
  summary: string | null;
  content_html: string | null;
  content_text: string | null;
  published_at: string;
  source_url: string | null;
  subscription_title: string | null;
  subscription_id: string | null;
  upvote_count: number;
  upvoted: number;
  favorited: number;
  archived: number;
};

export function ArticlePage() {
  const { shareId } = useParams<{ shareId: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function load() {
    if (!shareId) return;
    const data = await fetchJson<{ article: Article }>(
      apiUrl(`/articles/${shareId}`),
    );
    setArticle(data.article);
  }

  useEffect(() => {
    load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, [shareId]);

  async function toggle(
    action: "upvote" | "favorite" | "archive",
  ) {
    if (!shareId) return;
    await fetchJson(apiUrl(`/articles/${shareId}/${action}`), {
      method: "POST",
      body: "{}",
    });
    await load();
  }

  function copyLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (error) {
    return (
      <Layout title="Article">
        <div className="alert alert-error">{error}</div>
      </Layout>
    );
  }

  if (!article) {
    return (
      <Layout title="Article">
        <p className="muted">Loading…</p>
      </Layout>
    );
  }

  return (
    <Layout title={article.title}>
      <p className="muted">
        <Link to="/">← Feed</Link>
        {article.subscription_id && (
          <>
            {" · "}
            <Link to={`/subscriptions/${article.subscription_id}`}>
              {article.subscription_title}
            </Link>
          </>
        )}
      </p>

      <div className="card">
        <h2>{article.title}</h2>
        <p className="muted">
          {new Date(article.published_at).toLocaleString()}
          {" · "}
          <code>/a/{article.share_id}</code>
        </p>

        <div className="actions">
          <button
            className={`btn ${article.upvoted ? "btn-active" : "btn-secondary"}`}
            onClick={() => toggle("upvote")}
          >
            ▲ {article.upvote_count}
          </button>
          <button
            className={`btn ${article.favorited ? "btn-active" : "btn-secondary"}`}
            onClick={() => toggle("favorite")}
          >
            {article.favorited ? "★ Favorited" : "☆ Favorite"}
          </button>
          <button
            className={`btn ${article.archived ? "btn-active" : "btn-secondary"}`}
            onClick={() => toggle("archive")}
          >
            {article.archived ? "Archived" : "Archive"}
          </button>
          <button className="btn btn-secondary" onClick={copyLink}>
            {copied ? "Copied!" : "Copy link"}
          </button>
          <button
            className="btn btn-secondary no-print"
            onClick={() => window.print()}
          >
            Print / PDF
          </button>
          {article.source_url && (
            <a
              className="btn btn-secondary"
              href={article.source_url}
              target="_blank"
              rel="noreferrer"
            >
              Original
            </a>
          )}
        </div>

        {article.content_html ? (
          <div
            className="article-body"
            dangerouslySetInnerHTML={{ __html: article.content_html }}
          />
        ) : (
          <div className="article-body">
            <pre style={{ whiteSpace: "pre-wrap" }}>
              {article.content_text ?? article.summary ?? "No content"}
            </pre>
          </div>
        )}
      </div>
    </Layout>
  );
}
