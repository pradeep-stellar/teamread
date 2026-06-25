import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiUrl, fetchJson } from "./api";

type Me = { user: { email: string; name?: string } | null; authenticated: boolean };

export function Layout({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    fetchJson<Me>(apiUrl("/me"))
      .then(setMe)
      .catch(() => setMe({ user: null, authenticated: false }));
  }, []);

  return (
    <div className="layout">
      <header>
        <h1>
          <Link to="/" style={{ textDecoration: "none", color: "inherit" }}>
            Teamread
          </Link>
        </h1>
        <nav className="nav">
          <Link to="/subscriptions">Subscriptions</Link>
          <Link to="/favorites">Favorites</Link>
          <Link to="/archives">Archives</Link>
          <Link to="/settings">Settings</Link>
          {me?.user && (
            <span className="muted" title={me.user.email}>
              {me.user.name ?? me.user.email}
            </span>
          )}
          {title && <span className="muted">{title}</span>}
        </nav>
      </header>
      {children}
    </div>
  );
}
