import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiUrl, fetchJson } from "./api";
import { Layout } from "./Layout";

type Settings = Record<string, string>;

export function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({});
  const [form, setForm] = useState({
    org_name: "",
    timezone: "",
    app_hostname: "",
    email_domain: "",
    access_team_name: "",
    rss_refresh_minutes: "15",
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchJson<{ settings: Settings }>(apiUrl("/settings"))
      .then((d) => {
        setSettings(d.settings);
        setForm({
          org_name: d.settings.org_name ?? "",
          timezone: d.settings.timezone ?? "",
          app_hostname: d.settings.app_hostname ?? "",
          email_domain: d.settings.email_domain ?? "",
          access_team_name: d.settings.access_team_name ?? "",
          rss_refresh_minutes: d.settings.rss_refresh_minutes ?? "15",
        });
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load settings"),
      );
  }, []);

  async function save() {
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetchJson<{ settings: Settings }>(apiUrl("/settings"), {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      setSettings(res.settings);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout
      eyebrow="Configuration"
      title="Settings"
      lead="Admins on your email domain can update organization and feed settings."
    >
      <Link to="/" className="back-link">
        ← Feed
      </Link>

      {error && <div className="alert alert-error">{error}</div>}
      {saved && <div className="alert alert-success">Settings saved.</div>}

      <div className="card">
        <p className="section-eyebrow">Organization</p>
        <h2>Team profile</h2>
        <p className="muted">
          Admins: anyone with an email on your configured domain. Changes apply
          immediately.
        </p>

        <label>Organization name</label>
        <input
          value={form.org_name}
          onChange={(e) => setForm({ ...form, org_name: e.target.value })}
        />

        <label>Timezone</label>
        <input
          value={form.timezone}
          onChange={(e) => setForm({ ...form, timezone: e.target.value })}
        />

        <label>App hostname</label>
        <input
          value={form.app_hostname}
          onChange={(e) => setForm({ ...form, app_hostname: e.target.value })}
        />

        <label>Email domain</label>
        <p className="muted">
          Users with an <code>@domain</code> address can manage settings and
          receive newsletter inboxes at unique addresses on this domain.
        </p>
        <input
          value={form.email_domain}
          onChange={(e) => setForm({ ...form, email_domain: e.target.value })}
        />

        <label>Zero Trust team</label>
        <input
          value={form.access_team_name}
          onChange={(e) =>
            setForm({ ...form, access_team_name: e.target.value })
          }
        />

        <p className="section-eyebrow">RSS feeds</p>
        <h2>Polling</h2>
        <p className="muted">
          Cloudflare cron checks every 5 minutes; feeds poll only after this
          window elapses.
        </p>

        <label>Refresh interval (minutes)</label>
        <input
          type="number"
          min={5}
          max={1440}
          value={form.rss_refresh_minutes}
          onChange={(e) =>
            setForm({ ...form, rss_refresh_minutes: e.target.value })
          }
        />

        {settings.rss_last_polled_at && (
          <p className="muted">
            Last RSS poll:{" "}
            {new Date(settings.rss_last_polled_at).toLocaleString()}
          </p>
        )}

        <button className="btn" disabled={loading} onClick={save}>
          Save settings
        </button>
      </div>

      {settings.setup_complete && (
        <div className="card card-warm">
          <p className="section-eyebrow">Status</p>
          <h2>Ready</h2>
          <p className="muted">
            Setup complete · Admins: @{settings.email_domain || "—"}
          </p>
        </div>
      )}
    </Layout>
  );
}
