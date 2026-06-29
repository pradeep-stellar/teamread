import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiUrl, fetchJson } from "./api";
import { Layout } from "./Layout";

type Subscription = {
  id: string;
  type: string;
  title: string;
  url: string | null;
  created_at: string;
  inbox_address: string | null;
  article_count: number;
};

export function SubscriptionsPage() {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [rssTitle, setRssTitle] = useState("");
  const [rssUrl, setRssUrl] = useState("");
  const [emailTitle, setEmailTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    const data = await fetchJson<{ subscriptions: Subscription[] }>(
      apiUrl("/subscriptions"),
    );
    setSubs(data.subscriptions);
  }

  useEffect(() => {
    load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, []);

  async function addRss() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJson<{ id: string }>(apiUrl("/subscriptions/rss"), {
        method: "POST",
        body: JSON.stringify({ title: rssTitle, url: rssUrl }),
      });
      setRssTitle("");
      setRssUrl("");
      await load();
      await fetchJson(apiUrl(`/subscriptions/${res.id}/poll`), {
        method: "POST",
        body: "{}",
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  async function addEmail() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJson<{ id: string; address: string }>(
        apiUrl("/subscriptions/email"),
        {
          method: "POST",
          body: JSON.stringify({ title: emailTitle }),
        },
      );
      setEmailTitle("");
      await load();
      alert(`Inbox address: ${res.address}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  async function deleteSub(id: string, type: string) {
    const label = type === "email" ? "email subscription and inbox" : "subscription";
    if (!confirm(`Delete this ${label}?`)) return;
    setLoading(true);
    try {
      await fetchJson(apiUrl(`/subscriptions/${id}`), { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  function copyAddress(address: string) {
    navigator.clipboard.writeText(address);
  }

  return (
    <Layout
      eyebrow="Sources"
      title="Subscriptions"
      lead="Add RSS feeds or email newsletter inboxes for your team."
    >
      <Link to="/" className="back-link">
        ← Feed
      </Link>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <p className="section-eyebrow">RSS</p>
        <h2>Add feed</h2>
        <label>Title</label>
        <input value={rssTitle} onChange={(e) => setRssTitle(e.target.value)} />
        <label>Feed URL</label>
        <input value={rssUrl} onChange={(e) => setRssUrl(e.target.value)} />
        <button
          className="btn"
          disabled={loading || !rssTitle || !rssUrl}
          onClick={addRss}
        >
          Add RSS
        </button>
      </div>

      <div className="card">
        <p className="section-eyebrow">Email</p>
        <h2>Add newsletter</h2>
        <p className="muted">
          Creates a unique inbox address. Use it to sign up for newsletters and
          confirm subscriptions.
        </p>
        <label>Title</label>
        <input
          value={emailTitle}
          onChange={(e) => setEmailTitle(e.target.value)}
        />
        <button
          className="btn"
          disabled={loading || !emailTitle}
          onClick={addEmail}
        >
          Create inbox address
        </button>
      </div>

      <div className="card">
        <p className="section-eyebrow">Library</p>
        <h2>Your subscriptions</h2>
        {subs.length === 0 ? (
          <p className="empty-state">None yet.</p>
        ) : (
          <ul className="article-list">
            {subs.map((s) => (
              <li key={s.id}>
                <Link to={`/subscriptions/${s.id}`}>
                  <strong>{s.title}</strong>
                </Link>{" "}
                <span className="muted">
                  ({s.type} · {s.article_count} articles)
                </span>
                <br />
                {s.url && <span className="muted">{s.url}</span>}
                {s.inbox_address && (
                  <>
                    <br />
                    <code>{s.inbox_address}</code>{" "}
                    <button
                      className="btn-inline"
                      onClick={() => copyAddress(s.inbox_address!)}
                    >
                      Copy
                    </button>
                  </>
                )}
                <br />
                <button
                  className="btn btn-secondary"
                  style={{ marginTop: "0.5rem" }}
                  disabled={loading}
                  onClick={() => deleteSub(s.id, s.type)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}
