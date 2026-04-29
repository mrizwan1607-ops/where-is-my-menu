/**
 * CSRF protection using the double-submit cookie pattern.
 *
 * A random token is set in a readable (non-HttpOnly) cookie.
 * State-changing requests must include the same token in the X-CSRF-Token header.
 * Since cross-origin attackers can't read cookies, they can't forge the header.
 */

const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_HEADER_NAME = "X-CSRF-Token";
const CSRF_TOKEN_LENGTH = 32;

/**
 * Generate a random CSRF token.
 */
function generateCsrfToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CSRF_TOKEN_LENGTH));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Get the Set-Cookie header string for the CSRF token.
 * The cookie is NOT HttpOnly so the frontend JS can read it.
 */
export function setCsrfCookie(token?: string): string {
  const csrfToken = token || generateCsrfToken();
  return `${CSRF_COOKIE_NAME}=${csrfToken}; Path=/; SameSite=Lax; Max-Age=86400`;
}

/**
 * Extract the CSRF token from the request cookie.
 */
function getCsrfFromCookie(request: Request): string | null {
  const cookies = request.headers.get("Cookie");
  if (!cookies) return null;
  const match = cookies.match(new RegExp(`${CSRF_COOKIE_NAME}=([^;]+)`));
  return match ? match[1] : null;
}

/**
 * Extract the CSRF token from the request header.
 */
function getCsrfFromHeader(request: Request): string | null {
  return request.headers.get(CSRF_HEADER_NAME);
}

/**
 * Validate CSRF token on state-changing requests (POST, PUT, DELETE).
 * Returns null if valid, or an error Response if invalid.
 *
 * Skips validation for:
 * - GET/HEAD/OPTIONS requests (safe methods)
 * - Player API endpoints (used by device clients, not browsers)
 */
export function validateCsrf(request: Request): Response | null {
  const method = request.method.toUpperCase();

  // Safe methods don't need CSRF protection
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  // Player API endpoints are called by Android/device clients (no cookies),
  // not by browsers, so CSRF doesn't apply.
  // Auth endpoints (login, register, forgot-password, reset-password) are
  // exempt because users may not have a CSRF cookie yet on their first visit.
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/player/") || url.pathname.startsWith("/api/auth/")) {
    return null;
  }

  const cookieToken = getCsrfFromCookie(request);
  const headerToken = getCsrfFromHeader(request);

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return Response.json(
      { error: "Invalid or missing CSRF token" },
      { status: 403 },
    );
  }

  return null;
}
