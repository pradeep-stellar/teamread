import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiUrl, fetchJson } from "./api";
import { Layout } from "./Layout";

type Subscription = {
  id: string;
  type: string;
  title: string;
  url: string | null;
  inbox_address: string | null;
  updated_at: string;
};

type Article = {
  id: string;
  share_id: string;
  title: string;
  summary: string | null;
  published_at: string;
  upvote_count: number;
};

export function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [sub, setSub] = useState<Subscription | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);

  async function load() {
    if (!id) return;
    const [subData, artData] = await Promise.all([
      fetchJson<{ subscription: Subscription }>(apiUrl(`/subscriptions/${id}`)),
      fetchJson<{ articles: Article[] }>(apiUrl(`/subscriptions/${id}/articles`)),
    ]);
    setSub(subData.subscription);
    setArticles(artData.articles);
  }

  useEffect(() => {
    load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, [id]);

  async function pollNow() {
    if (!id) return;
    setPolling(true);
    try {
      const res = await fetchJson<{ ingested: number }>(
        apiUrl(`/subscriptions/${id}/poll`),
        { method: "POST", body: "{}" },
      );
      alert(`Polled feed — ${res.ingested} new article(s)`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Poll failed");
    } finally {
      setPolling(false);
    }
  }

  if (error) {
    return (
      <Layout title="Subscription">
        <div className="alert alert-error">{error}</div>
      </Layout>
    );
  }

  if (!sub) {
    return (
      <Layout title="Subscription">
        <p className="muted">Loading…</p>
      </Layout>
    );
  }

  return (
    <Layout eyebrow="Subscription" title={sub.title}>
      <Link to="/subscriptions" className="back-link">
        ← Subscriptions
      </Link>

      <div className="card">
        <p className="section-eyebrow">{sub.type.toUpperCase()}</p>
        <p className="muted">Type: {sub.type}</p>
        {sub.url && (
          <p>
            <a href={sub.url} target="_blank" rel="noreferrer">
              {sub.url}
            </a>
          </p>
        )}
        {sub.inbox_address && (
          <p>
            Inbox: <code>{sub.inbox_address}</code>
          </p>
        )}
        {sub.type === "rss" && (
          <button
            className="btn"
            disabled={polling}
            onClick={pollNow}
          >
            {polling ? "Polling…" : "Poll now"}
          </button>
        )}
        <p className="muted">
          Last updated: {new Date(sub.updated_at).toLocaleString()}
        </p>
      </div>

      <div className="card">
        <p className="section-eyebrow">Articles</p>
        <h2>{articles.length} published</h2>
        {articles.length === 0 ? (
          <p className="empty-state">No articles yet for this subscription.</p>
        ) : (
          <ul className="article-list">
            {articles.map((a) => (
              <li key={a.id}>
                <Link to={`/a/${a.share_id}`}>{a.title}</Link>
                <div className="article-meta">
                  {new Date(a.published_at).toLocaleString()}
                  {a.upvote_count > 0 && ` · ▲ ${a.upvote_count}`}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}
