import type { Route } from "./+types/register";
import { hashPassword, signJWT, setAuthCookie, generateId, generateVerificationToken, hashToken, getTokenExpiry } from "~/lib/auth";
import { checkRateLimit, getRateLimitKey, recordRateLimitHit } from "~/lib/rate-limit";
import { sendVerificationEmail } from "~/lib/email";

interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  tenantName: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const db = context.cloudflare.env.DB;

  // Rate limiting
  const rateLimitKey = getRateLimitKey(request);
  const rateLimit = await checkRateLimit(db, rateLimitKey, "register");
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many registration attempts. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const body = (await request.json()) as RegisterRequest;
  const { email, password, name, tenantName } = body;

  // Validation
  if (!email || !password || !name || !tenantName) {
    return Response.json({ error: "All fields are required" }, { status: 400 });
  }

  if (password.length < 8) {
    return Response.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 }
    );
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return Response.json({ error: "Invalid email format" }, { status: 400 });
  }

  // Record this registration attempt (prevents mass account creation)
  await recordRateLimitHit(db, rateLimitKey, "register");

  // Check if email already exists
  const existingUser = await db
    .prepare("SELECT id FROM users WHERE email = ?")
    .bind(email.toLowerCase())
    .first();

  if (existingUser) {
    return Response.json(
      { error: "Email already registered" },
      { status: 409 }
    );
  }

  // Create tenant
  const tenantId = generateId();
  await db
    .prepare("INSERT INTO tenants (id, name) VALUES (?, ?)")
    .bind(tenantId, tenantName)
    .run();

  // Create user
  const userId = generateId();
  const passwordHash = await hashPassword(password);

  // Check if this is the super admin email
  const isSuperAdmin = email.toLowerCase() === "akbar.sha03@gmail.com";

  // Generate verification token
  const verificationToken = generateVerificationToken();
  const tokenHash = await hashToken(verificationToken);
  const tokenExpiry = getTokenExpiry();

  await db
    .prepare(
      "INSERT INTO users (id, tenant_id, email, password_hash, name, role, email_verified, verification_token_hash, verification_token_expires_at, is_super_admin) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)"
    )
    .bind(userId, tenantId, email.toLowerCase(), passwordHash, name, "owner", tokenHash, tokenExpiry, isSuperAdmin ? 1 : 0)
    .run();

  // Send verification email
  const url = new URL(request.url);
  const verificationUrl = `${url.protocol}//${url.host}/api/auth/verify?token=${verificationToken}`;
  await sendVerificationEmail(email.toLowerCase(), name, verificationUrl);

  // Generate JWT
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  const token = await signJWT(
    {
      sub: userId,
      email: email.toLowerCase(),
      name,
      tenantId,
      role: "owner",
      ...(isSuperAdmin && { isSuperAdmin: true }),
    },
    jwtSecret
  );

  // Return user info with auth cookie
  return new Response(
    JSON.stringify({
      user: {
        id: userId,
        email: email.toLowerCase(),
        name,
        tenantId,
        role: "owner",
        emailVerified: false,
        isSuperAdmin,
      },
      tenant: {
        id: tenantId,
        name: tenantName,
      },
    }),
    {
      status: 201,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": setAuthCookie(token),
      },
    }
  );
}
