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
  endpoint,
  emptyMessage,
}: {
  title: string;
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
    <Layout title={title}>
      <p className="muted">
        <Link to="/">← Feed</Link>
      </p>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="card">
        {articles.length === 0 ? (
          <p className="muted">{emptyMessage}</p>
        ) : (
          <ul className="article-list">
            {articles.map((a) => (
              <li key={a.id}>
                <Link to={`/a/${a.share_id}`}>
                  <strong>{a.title}</strong>
                </Link>
                <br />
                <span className="muted">
                  {new Date(a.published_at).toLocaleString()}
                </span>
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
      title="Favorites"
      endpoint="/favorites"
      emptyMessage="No favorites yet. Star articles from the article page."
    />
  );
}

export function ArchivesPage() {
  return (
    <ArticleListPage
      title="Archives"
      endpoint="/archives"
      emptyMessage="No archived articles yet."
    />
  );
}
