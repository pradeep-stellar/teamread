import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchJson, getSetupToken, setupApiUrl } from "./api";
import { Layout } from "./Layout";

type SetupStatus = {
  complete: boolean;
  missing: string[];
  steps: { id: string; title: string; complete: boolean; message?: string }[];
  settings: Record<string, string>;
};

type Checks = {
  checks: Record<string, { ok: boolean; message: string }>;
};

const STEPS = [
  { id: "welcome", label: "Welcome" },
  { id: "app_url", label: "App URL" },
  { id: "email_domain", label: "Email" },
  { id: "auth", label: "Auth" },
  { id: "admin", label: "Admin" },
  { id: "done", label: "Done" },
] as const;

export function SetupPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [checks, setChecks] = useState<Checks | null>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    org_name: "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    app_hostname: "",
    email_domain: "",
    access_team_name: "",
    admin_email: "",
    demo_rss_url: "https://hnrss.org/frontpage",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const token = getSetupToken();

  useEffect(() => {
    if (!token) {
      setError(
        "Setup requires a token. Open /setup?token=YOUR_SETUP_TOKEN (set SETUP_TOKEN secret on deploy).",
      );
      return;
    }
    loadStatus();
  }, [token]);

  async function loadStatus() {
    try {
      const data = await fetchJson<SetupStatus>(setupApiUrl("/status"));
      setStatus(data);
      setForm((f) => ({
        ...f,
        org_name: data.settings.org_name ?? f.org_name,
        timezone: data.settings.timezone ?? f.timezone,
        app_hostname: data.settings.app_hostname ?? f.app_hostname,
        email_domain: data.settings.email_domain ?? f.email_domain,
        access_team_name: data.settings.access_team_name ?? f.access_team_name,
        admin_email: data.settings.admin_email ?? f.admin_email,
        demo_rss_url: data.settings.demo_rss_url ?? f.demo_rss_url,
      }));
      if (data.complete) navigate("/");
      const checksData = await fetchJson<Checks>(setupApiUrl("/checks"));
      setChecks(checksData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load setup status");
    }
  }

  async function saveSettings(fields: Partial<typeof form>) {
    setLoading(true);
    setError(null);
    try {
      await fetchJson(setupApiUrl("/settings"), {
        method: "PATCH",
        body: JSON.stringify(fields),
      });
      await loadStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setLoading(false);
    }
  }

  async function confirmAdmin() {
    if (!form.admin_email) {
      setError("Enter admin email");
      return;
    }
    setLoading(true);
    try {
      await fetchJson(setupApiUrl("/confirm-admin"), {
        method: "POST",
        body: JSON.stringify({ email: form.admin_email }),
      });
      await loadStatus();
      setStep(5);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  async function completeSetup() {
    setLoading(true);
    try {
      await fetchJson(setupApiUrl("/complete"), { method: "POST", body: "{}" });
      navigate("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Complete failed");
    } finally {
      setLoading(false);
    }
  }

  const currentStepId = STEPS[step]?.id;

  return (
    <Layout
      eyebrow="Onboarding"
      title="Setup"
      lead="Configure your team news aggregator. This wizard runs once after deploy."
    >
      {!token && (
        <div className="alert alert-error">
          Missing setup token. Deploy with SETUP_TOKEN secret, then visit{" "}
          <code>/setup?token=…</code>
        </div>
      )}

      <div className="steps">
        {STEPS.map((s, i) => (
          <span
            key={s.id}
            className={`step ${status?.steps.find((x) => x.id === s.id)?.complete ? "done" : ""} ${i === step ? "active" : ""}`}
          >
            {s.label}
          </span>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {currentStepId === "welcome" && (
          <>
            <h2>Welcome to Teamread</h2>
            <p className="muted">
              Configure your team news aggregator. This wizard runs once after
              deploy.
            </p>
            <label>Organization name</label>
            <input
              value={form.org_name}
              onChange={(e) => setForm({ ...form, org_name: e.target.value })}
              placeholder="Acme Engineering"
            />
            <label>Timezone</label>
            <input
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            />
            <button
              className="btn"
              disabled={loading || !form.org_name}
              onClick={async () => {
                await saveSettings({
                  org_name: form.org_name,
                  timezone: form.timezone,
                });
                setStep(1);
              }}
            >
              Continue
            </button>
          </>
        )}

        {currentStepId === "app_url" && (
          <>
            <h2>App URL</h2>
            <p className="muted">
              Custom hostname for your team (e.g. news.yourcompany.com). Add a
              Worker route or custom domain in Cloudflare dashboard.
            </p>
            <label>App hostname</label>
            <input
              value={form.app_hostname}
              onChange={(e) =>
                setForm({ ...form, app_hostname: e.target.value })
              }
              placeholder="news.yourcompany.com"
            />
            <button
              className="btn"
              disabled={loading || !form.app_hostname}
              onClick={async () => {
                await saveSettings({ app_hostname: form.app_hostname });
                setStep(2);
              }}
            >
              Continue
            </button>
          </>
        )}

        {currentStepId === "email_domain" && (
          <>
            <h2>Email domain</h2>
            <p className="muted">
              Domain for per-subscription inbox addresses. Must use Cloudflare
              DNS with Email Routing enabled.
            </p>
            <label>Email domain</label>
            <input
              value={form.email_domain}
              onChange={(e) =>
                setForm({ ...form, email_domain: e.target.value })
              }
              placeholder="mail.yourcompany.com"
            />
            <ul className="checklist muted">
              <li>
                Run: <code>wrangler email routing enable {form.email_domain || "mail.example.com"}</code>
              </li>
              <li>
                Enable catch-all → Send to Worker <strong>teamread</strong>
              </li>
              <li>See docs/setup/email-routing.md</li>
            </ul>
            {checks?.checks.email_domain && (
              <p className="muted">{checks.checks.email_domain.message}</p>
            )}
            <button
              className="btn"
              disabled={loading || !form.email_domain}
              onClick={async () => {
                await saveSettings({ email_domain: form.email_domain });
                setStep(3);
              }}
            >
              Continue
            </button>
          </>
        )}

        {currentStepId === "auth" && (
          <>
            <h2>Zero Trust SSO</h2>
            <p className="muted">
              Create a Cloudflare Access application for your app hostname. See
              docs/setup/zero-trust.md.
            </p>
            <label>Zero Trust team / org label</label>
            <input
              value={form.access_team_name}
              onChange={(e) =>
                setForm({ ...form, access_team_name: e.target.value })
              }
              placeholder="yourteam.cloudflareaccess.com"
            />
            <ul className="checklist muted">
              <li>Add identity provider (Google, Okta, etc.)</li>
              <li>
                Access app: <code>https://{form.app_hostname || "news.example.com"}/*</code>
              </li>
              <li>Enable JWT headers (Cf-Access-Jwt-Assertion)</li>
            </ul>
            {checks?.checks.zero_trust && (
              <p className="muted">{checks.checks.zero_trust.message}</p>
            )}
            <button
              className="btn"
              disabled={loading || !form.access_team_name}
              onClick={async () => {
                await saveSettings({
                  access_team_name: form.access_team_name,
                });
                setStep(4);
              }}
            >
              Continue
            </button>
          </>
        )}

        {currentStepId === "admin" && (
          <>
            <h2>Admin account</h2>
            <p className="muted">
              Email of the first admin (should match your SSO identity after
              Access is live).
            </p>
            <label>Admin email</label>
            <input
              type="email"
              value={form.admin_email}
              onChange={(e) =>
                setForm({ ...form, admin_email: e.target.value })
              }
              placeholder="you@yourcompany.com"
            />
            <button
              className="btn"
              disabled={loading}
              onClick={confirmAdmin}
            >
              Confirm admin
            </button>
          </>
        )}

        {currentStepId === "done" && (
          <>
            <h2>Finish setup</h2>
            <p className="muted">
              Optionally seed a demo RSS feed to verify ingestion.
            </p>
            <label>Demo RSS URL (optional)</label>
            <input
              value={form.demo_rss_url}
              onChange={(e) =>
                setForm({ ...form, demo_rss_url: e.target.value })
              }
            />
            {status && status.missing.length > 0 && (
              <div className="alert">
                Missing: {status.missing.join(", ")}
              </div>
            )}
            <button
              className="btn"
              disabled={loading}
              onClick={async () => {
                if (form.demo_rss_url) {
                  await saveSettings({ demo_rss_url: form.demo_rss_url });
                }
                await completeSetup();
              }}
            >
              Complete setup
            </button>
          </>
        )}
      </div>

      {step > 0 && (
        <button
          className="btn btn-secondary"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          Back
        </button>
      )}
    </Layout>
  );
}
