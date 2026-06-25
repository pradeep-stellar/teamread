function getSetupToken(): string {
  return new URLSearchParams(window.location.search).get("token") ?? "";
}

export function setupApiUrl(path: string): string {
  const token = getSetupToken();
  const url = `/api/setup${path}`;
  if (!token) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}token=${encodeURIComponent(token)}`;
}

export function apiUrl(path: string): string {
  return `/api${path}`;
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

export { getSetupToken };
