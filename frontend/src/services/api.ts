const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  (import.meta.env.VITE_API_URL as string | undefined) ||
  "/api/v1";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let accessTokenMemory: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export function registerUnauthorizedHandler(cb: () => void): void {
  onUnauthorizedCallback = cb;
}

export async function performRefresh(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        setAccessToken(null);
        return null;
      }
      const data = (await res.json()) as { accessToken?: string };
      if (data.accessToken) {
        setAccessToken(data.accessToken);
        return data.accessToken;
      }
      return null;
    } catch {
      setAccessToken(null);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers: customHeaders, ...rest } = options;

  const makeHeaders = (token: string | null): Headers => {
    const h = new Headers(customHeaders);
    if (!h.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
      h.set("Content-Type", "application/json");
    }
    if (token) {
      h.set("Authorization", `Bearer ${token}`);
    }
    return h;
  };

  let res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: makeHeaders(accessTokenMemory),
    credentials: "include",
  });

  if (res.status === 401 && !skipAuthRefresh && !path.startsWith("/auth/login")) {
    const newToken = await performRefresh();
    if (newToken) {
      res = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: makeHeaders(newToken),
        credentials: "include",
      });
    } else if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const errObj = (isJson && typeof payload === "object" && payload !== null
      ? payload
      : {}) as { error?: string; message?: string; reasons?: unknown; details?: unknown };
    throw new ApiClientError(
      res.status,
      errObj.error ?? "API_ERROR",
      errObj.message ?? `Request failed (${res.status})`,
      errObj.reasons ?? errObj.details
    );
  }

  return payload as T;
}

export async function downloadCsvReport(
  path: string,
  fallbackFilename: string
): Promise<void> {
  const runFetch = (token: string | null) =>
    fetch(`${API_BASE}${path}`, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: "include",
    });

  let res = await runFetch(accessTokenMemory);
  if (res.status === 401) {
    const newToken = await performRefresh();
    if (newToken) {
      res = await runFetch(newToken);
    }
  }

  if (!res.ok) {
    throw new ApiClientError(res.status, "EXPORT_FAILED", "Failed to export report.");
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") ?? "";
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  const filename = match?.[1] ?? fallbackFilename;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
