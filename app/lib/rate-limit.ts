/**
 * D1-based sliding window rate limiter.
 *
 * Tracks failed attempts per (key, endpoint) in a sliding time window.
 * Only failed attempts are recorded — successful logins don't count.
 * Periodically cleans up expired entries.
 */

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
}

interface RateLimitOptions {
  maxAttempts?: number;
  windowMinutes?: number;
}

const DEFAULT_WINDOW_MINUTES = 15;
const MAX_ATTEMPTS_LOGIN = 5;
const MAX_ATTEMPTS_REGISTER = 3;
const MAX_ATTEMPTS_FORGOT_PASSWORD = 3;

const LIMITS: Record<string, number> = {
  login: MAX_ATTEMPTS_LOGIN,
  register: MAX_ATTEMPTS_REGISTER,
  "forgot-password": MAX_ATTEMPTS_FORGOT_PASSWORD,
};

/**
 * Extract a rate-limit key from the request (IP-based).
 */
export function getRateLimitKey(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/**
 * Check if a request is within rate limits (does NOT record the attempt).
 * Call `recordRateLimitHit` after a failed attempt.
 */
export async function checkRateLimit(
  db: D1Database,
  key: string,
  endpoint: string,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const maxAttempts = options.maxAttempts ?? LIMITS[endpoint] ?? MAX_ATTEMPTS_LOGIN;
  const windowMinutes = options.windowMinutes ?? DEFAULT_WINDOW_MINUTES;
  const windowSeconds = windowMinutes * 60;
  
  const windowStart = new Date(
    Date.now() - windowSeconds * 1000,
  ).toISOString();

  // Count recent failed attempts
  const countResult = await db
    .prepare(
      "SELECT COUNT(*) as count FROM rate_limits WHERE key = ? AND endpoint = ? AND attempted_at > ?",
    )
    .bind(key, endpoint, windowStart)
    .first<{ count: number }>();

  const currentCount = countResult?.count ?? 0;

  if (currentCount >= maxAttempts) {
    // Find the oldest attempt in the window to calculate retry-after
    const oldest = await db
      .prepare(
        "SELECT attempted_at FROM rate_limits WHERE key = ? AND endpoint = ? AND attempted_at > ? ORDER BY attempted_at ASC LIMIT 1",
      )
      .bind(key, endpoint, windowStart)
      .first<{ attempted_at: string }>();

    const retryAfterSeconds = oldest
      ? Math.ceil(
          (new Date(oldest.attempted_at).getTime() +
            windowSeconds * 1000 -
            Date.now()) /
            1000,
        )
      : windowSeconds;

    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, retryAfterSeconds),
    };
  }

  return {
    allowed: true,
    remaining: maxAttempts - currentCount,
  };
}

/**
 * Record a failed attempt. Call this ONLY after auth failure.
 */
export async function recordRateLimitHit(
  db: D1Database,
  key: string,
  endpoint: string,
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO rate_limits (key, endpoint, attempted_at) VALUES (?, ?, datetime('now'))",
    )
    .bind(key, endpoint)
    .run();

  // Cleanup old entries (1% chance per request to avoid doing it every time)
  if (Math.random() < 0.01) {
    const windowStart = new Date(
      Date.now() - DEFAULT_WINDOW_MINUTES * 60 * 1000,
    ).toISOString();
    await db
      .prepare("DELETE FROM rate_limits WHERE attempted_at < ?")
      .bind(windowStart)
      .run();
  }
}
