import { Link, NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiUrl, fetchJson } from "./api";

type Me = {
  user: { email: string; name?: string } | null;
  authenticated: boolean;
};

const NAV_ITEMS = [
  { to: "/subscriptions", label: "Subscriptions" },
  { to: "/favorites", label: "Favorites" },
  { to: "/archives", label: "Archives" },
  { to: "/settings", label: "Settings" },
] as const;

export function Layout({
  title,
  eyebrow,
  lead,
  children,
}: {
  title?: string;
  eyebrow?: string;
  lead?: string;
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
      <header className="site-header">
        <Link to="/" className="brand">
          <img
            src="/assets/logos/symbol-color.svg"
            alt=""
            className="brand-symbol"
            width={22}
            height={22}
          />
          <span className="brand-name">Teamread</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              {item.label}
            </NavLink>
          ))}
          {me?.user && (
            <span className="user-badge" title={me.user.email}>
              {me.user.name ?? me.user.email}
            </span>
          )}
        </nav>
      </header>

      {(eyebrow || title || lead) && (
        <div className="page-header">
          {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
          {title && <h1 className="page-title">{title}</h1>}
          {lead && <p className="page-lead">{lead}</p>}
        </div>
      )}

      {children}
    </div>
  );
}