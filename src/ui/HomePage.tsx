import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiUrl, fetchJson } from "./api";
import { Layout } from "./Layout";

type Article = {
  id: string;
  share_id: string;
  title: string;
  summary: string | null;
  published_at: string;
  source_url: string | null;
  subscription_title: string | null;
  subscription_type: string | null;
  subscription_id: string | null;
  upvote_count: number;
  upvoted: number;
  favorited: number;
};

export function HomePage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchJson<{ articles: Article[] }>(apiUrl("/articles"))
      .then((d) => setArticles(d.articles))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, []);

  return (
    <Layout
      eyebrow="Feed"
      title="Latest articles"
      lead="All articles from RSS and email subscriptions, newest first."
    >
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {articles.length === 0 ? (
          <p className="empty-state">
            No articles yet. Add a subscription to get started.
          </p>
        ) : (
          <ul className="article-list">
            {articles.map((a) => (
              <li key={a.id}>
                <Link to={`/a/${a.share_id}`}>{a.title}</Link>
                {a.subscription_title && (
                  <>
                    {" "}
                    <Link
                      to={`/subscriptions/${a.subscription_id}`}
                      className="muted"
                    >
                      {a.subscription_title}
                    </Link>
                  </>
                )}
                <div className="article-meta">
                  {new Date(a.published_at).toLocaleString()}
                  {a.upvote_count > 0 && ` · ▲ ${a.upvote_count}`}
                </div>
                {a.summary && <p>{a.summary}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}
