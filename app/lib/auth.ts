import type { JWTPayload, AuthContext } from "~/types";

/**
 * SECURITY: JWT Secret Configuration
 * 
 * The JWT_SECRET is stored as a Cloudflare Worker secret (NOT in wrangler.json).
 * 
 * Production Setup:
 *   1. Set secret via Cloudflare Dashboard or wrangler CLI:
 *      $ wrangler secret put JWT_SECRET
 *   2. Secret is encrypted at rest and injected at runtime via env.JWT_SECRET
 * 
 * Local Development:
 *   - Create a .dev.vars file (ignored by git) with: JWT_SECRET=your-dev-secret
 *   - See .dev.vars.example for template
 * 
 * Secret Rotation Procedure:
 *   1. Deploy new secret: wrangler secret put JWT_SECRET
 *   2. Wait 24h for old tokens to expire naturally (JWT_EXPIRY_HOURS)
 *   3. No code changes required - rotation is transparent to the application
 *   4. All existing sessions will remain valid during rotation period
 * 
 * Security Notes:
 *   - NEVER commit secrets to version control
 *   - Use strong random values (min 32 bytes) for production
 *   - Tokens expire after 24 hours (configurable via JWT_EXPIRY_HOURS)
 */

// ==================== Password Hashing ====================

const PBKDF2_ITERATIONS = 100000;
const SALT_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Hash a password using PBKDF2 with a random salt
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const encoder = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const hash = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    passwordKey,
    KEY_LENGTH * 8,
  );

  // Combine salt and hash, encode as base64
  const combined = new Uint8Array(SALT_LENGTH + KEY_LENGTH);
  combined.set(salt, 0);
  combined.set(new Uint8Array(hash), SALT_LENGTH);

  return btoa(String.fromCharCode(...combined));
}

/**
 * Verify a password against a stored hash
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  try {
    const combined = Uint8Array.from(atob(storedHash), (c) => c.charCodeAt(0));
    const salt = combined.slice(0, SALT_LENGTH);
    const originalHash = combined.slice(SALT_LENGTH);

    const encoder = new TextEncoder();
    const passwordKey = await crypto.subtle.importKey(
      "raw",
      encoder.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );

    const hash = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt,
        iterations: PBKDF2_ITERATIONS,
        hash: "SHA-256",
      },
      passwordKey,
      KEY_LENGTH * 8,
    );

    const newHash = new Uint8Array(hash);

    // Constant-time comparison
    if (newHash.length !== originalHash.length) return false;
    let result = 0;
    for (let i = 0; i < newHash.length; i++) {
      result |= newHash[i] ^ originalHash[i];
    }
    return result === 0;
  } catch {
    return false;
  }
}

// ==================== JWT Functions ====================

const JWT_EXPIRY_HOURS = 24;

/**
 * Base64URL encode
 */
function base64UrlEncode(data: Uint8Array | string): string {
  const str = typeof data === "string" ? data : String.fromCharCode(...data);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Base64URL decode
 */
function base64UrlDecode(str: string): string {
  const padded = str + "=".repeat((4 - (str.length % 4)) % 4);
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  return atob(base64);
}

/**
 * Sign a JWT payload
 */
export async function signJWT(
  payload: Omit<JWTPayload, "iat" | "exp">,
  secret: string,
): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);

  const fullPayload: JWTPayload = {
    ...payload,
    iat: now,
    exp: now + JWT_EXPIRY_HOURS * 60 * 60,
  };

  const encoder = new TextEncoder();
  const headerEncoded = base64UrlEncode(JSON.stringify(header));
  const payloadEncoded = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerEncoded}.${payloadEncoded}`;

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  const signatureEncoded = base64UrlEncode(new Uint8Array(signature));

  return `${data}.${signatureEncoded}`;
}

/**
 * Verify and decode a JWT
 */
export async function verifyJWT(
  token: string,
  secret: string,
): Promise<JWTPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerEncoded, payloadEncoded, signatureEncoded] = parts;
    const data = `${headerEncoded}.${payloadEncoded}`;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    // Decode signature
    const signatureStr = base64UrlDecode(signatureEncoded);
    const signature = Uint8Array.from(signatureStr, (c) => c.charCodeAt(0));

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signature,
      encoder.encode(data),
    );
    if (!valid) return null;

    // Decode payload
    const payload = JSON.parse(base64UrlDecode(payloadEncoded)) as JWTPayload;

    // Check expiration
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

// ==================== Cookie Helpers ====================

const COOKIE_NAME = "auth_token";
const COOKIE_MAX_AGE = JWT_EXPIRY_HOURS * 60 * 60;

/**
 * Set the auth cookie on a response
 */
export function setAuthCookie(token: string, secure = false): string {
  const secureFlag = secure ? " Secure;" : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly;${secureFlag} SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`;
}

/**
 * Create a cookie string that clears the auth cookie
 */
export function clearAuthCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`;
}

/**
 * Extract auth token from request cookies
 */
export function getAuthCookie(request: Request): string | null {
  const cookies = request.headers.get("Cookie");
  if (!cookies) return null;

  const match = cookies.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return match ? match[1] : null;
}

// ==================== Auth Middleware ====================

/**
 * Require authentication for a request
 * Returns user context if valid, throws Response if not
 *
 * When a D1Database is provided, also checks jwt_invalidated_before
 * to support admin-initiated force logout.
 */
export async function requireAuth(
  request: Request,
  jwtSecret: string,
  db?: D1Database,
): Promise<AuthContext> {
  const token = getAuthCookie(request);

  if (!token) {
    throw new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const payload = await verifyJWT(token, jwtSecret);

  if (!payload) {
    throw new Response(JSON.stringify({ error: "Invalid or expired token" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Check if the token was issued before a forced invalidation
  if (db) {
    try {
      const user = await db
        .prepare("SELECT jwt_invalidated_before FROM users WHERE id = ?")
        .bind(payload.sub)
        .first<{ jwt_invalidated_before: string | null }>();

      if (user?.jwt_invalidated_before) {
        const invalidatedAt = new Date(user.jwt_invalidated_before + "Z").getTime() / 1000;
        if (payload.iat <= invalidatedAt) {
          throw new Response(
            JSON.stringify({ error: "Session invalidated. Please log in again." }),
            {
              status: 401,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }
    } catch (e) {
      // If this is already a Response (our 401), re-throw it
      if (e instanceof Response) throw e;
      // Otherwise, the column might not exist yet (pre-migration), ignore gracefully
    }
  }

  return {
    user: {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      tenantId: payload.tenantId,
      role: payload.role,
      isSuperAdmin: payload.isSuperAdmin || false,
    },
  };
}

/**
 * Optional authentication - returns null if not authenticated
 */
export async function optionalAuth(
  request: Request,
  jwtSecret: string,
): Promise<AuthContext | null> {
  try {
    return await requireAuth(request, jwtSecret);
  } catch {
    return null;
  }
}

// ==================== Role-Based Access Control ====================

const ROLE_HIERARCHY: Record<string, number> = {
  owner: 3,
  admin: 2,
  member: 1,
};

/**
 * Require authentication AND a minimum role level.
 * Role hierarchy: owner > admin > member
 */
export async function requireRole(
  request: Request,
  jwtSecret: string,
  minimumRole: "owner" | "admin" | "member",
): Promise<AuthContext> {
  const authContext = await requireAuth(request, jwtSecret);
  const userLevel = ROLE_HIERARCHY[authContext.user.role] ?? 0;
  const requiredLevel = ROLE_HIERARCHY[minimumRole] ?? 0;

  if (userLevel < requiredLevel) {
    throw new Response(
      JSON.stringify({
        error: "Forbidden: insufficient permissions",
      }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  return authContext;
}

/**
 * Require super admin access for platform-level operations
 */
export async function requireSuperAdmin(
  request: Request,
  jwtSecret: string,
  db?: D1Database,
): Promise<AuthContext> {
  const authContext = await requireAuth(request, jwtSecret, db);

  if (!authContext.user.isSuperAdmin) {
    throw new Response(
      JSON.stringify({
        error: "Forbidden: super admin access required",
      }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  return authContext;
}

// ==================== ID Generation ====================

/**
 * Generate a random ID
 */
export function generateId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ==================== Email Verification ====================

/**
 * Generate a random verification token (32 bytes = 64 hex chars)
 */
export function generateVerificationToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Hash a verification token using SHA-256
 */
export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = new Uint8Array(hashBuffer);
  return Array.from(hashArray)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Get token expiry time (24 hours from now)
 */
export function getTokenExpiry(): string {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + 24);
  return expiry.toISOString();
}

/**
 * Check if user account is older than 7 days
 */
export function isAccountOlderThan7Days(createdAt: string): boolean {
  const accountCreated = new Date(createdAt);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  return accountCreated < sevenDaysAgo;
}

// ==================== Password Reset ====================

/**
 * Generate a random reset token (32 bytes = 64 hex chars)
 */
export function generateResetToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Get reset token expiry time (1 hour from now)
 */
export function getResetTokenExpiry(): string {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + 1);
  return expiry.toISOString();
}
