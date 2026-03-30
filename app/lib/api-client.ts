/**
 * Client-side API helper that automatically includes the CSRF token
 * in the X-CSRF-Token header for all state-changing requests.
 */

function getCsrfToken(): string | null {
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : null;
}

/**
 * Wrapper around fetch that automatically adds CSRF token header
 * for POST, PUT, DELETE requests.
 */
export async function apiFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const method = (options.method || "GET").toUpperCase();

  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      const headers = new Headers(options.headers);
      headers.set("X-CSRF-Token", csrfToken);
      options.headers = headers;
    }
  }

  return fetch(url, options);
}
