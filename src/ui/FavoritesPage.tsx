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
};

export function ArticleListPage({
  title,
  eyebrow,
  lead,
  endpoint,
  emptyMessage,
}: {
  title: string;
  eyebrow: string;
  lead: string;
  endpoint: string;
  emptyMessage: string;
}) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchJson<{ articles: Article[] }>(apiUrl(endpoint))
      .then((d) => setArticles(d.articles))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [endpoint]);

  return (
    <Layout eyebrow={eyebrow} title={title} lead={lead}>
      <Link to="/" className="back-link">
        ← Feed
      </Link>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="card">
        {articles.length === 0 ? (
          <p className="empty-state">{emptyMessage}</p>
        ) : (
          <ul className="article-list">
            {articles.map((a) => (
              <li key={a.id}>
                <Link to={`/a/${a.share_id}`}>{a.title}</Link>
                <div className="article-meta">
                  {new Date(a.published_at).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}

export function FavoritesPage() {
  return (
    <ArticleListPage
      eyebrow="Saved"
      title="Favorites"
      lead="Articles you have starred for quick reference."
      endpoint="/favorites"
      emptyMessage="No favorites yet. Star articles from the article page."
    />
  );
}

export function ArchivesPage() {
  return (
    <ArticleListPage
      eyebrow="Reference"
      title="Archives"
      lead="Articles your team has archived for later."
      endpoint="/archives"
      emptyMessage="No archived articles yet."
    />
  );
}
