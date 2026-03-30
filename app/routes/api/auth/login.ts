import type { Route } from "./+types/login";
import { verifyPassword, signJWT, setAuthCookie, isAccountOlderThan7Days } from "~/lib/auth";
import { checkRateLimit, getRateLimitKey, recordRateLimitHit } from "~/lib/rate-limit";
import type { User, Tenant } from "~/types";

interface LoginRequest {
  email: string;
  password: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const db = context.cloudflare.env.DB;

  // Rate limiting (check only, don't record yet)
  const rateLimitKey = getRateLimitKey(request);
  const rateLimit = await checkRateLimit(db, rateLimitKey, "login");
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many login attempts. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const body = (await request.json()) as LoginRequest;
  const { email, password } = body;

  // Validation
  if (!email || !password) {
    return Response.json(
      { error: "Email and password are required" },
      { status: 400 }
    );
  }

  // Find user by email
  const user = await db
    .prepare("SELECT * FROM users WHERE email = ?")
    .bind(email.toLowerCase())
    .first<User>();

  if (!user) {
    // Record failed attempt
    await recordRateLimitHit(db, rateLimitKey, "login");
    return Response.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  // Verify password
  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    // Record failed attempt
    await recordRateLimitHit(db, rateLimitKey, "login");
    return Response.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  // Check 7-day rule for unverified accounts
  if (
    user.email_verified === 0 &&
    isAccountOlderThan7Days(user.created_at)
  ) {
    return Response.json(
      {
        error:
          "Your email has not been verified. Please verify your email to access the CMS.",
      },
      { status: 403 }
    );
  }

  // Get tenant info
  const tenant = await db
    .prepare("SELECT * FROM tenants WHERE id = ?")
    .bind(user.tenant_id)
    .first<Tenant>();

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
      sub: user.id,
      email: user.email,
      name: user.name,
      tenantId: user.tenant_id,
      role: user.role,
    },
    jwtSecret
  );

  // Return user info with auth cookie
  return new Response(
    JSON.stringify({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenantId: user.tenant_id,
        role: user.role,
        emailVerified: user.email_verified === 1,
      },
      tenant: tenant ? { id: tenant.id, name: tenant.name } : null,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": setAuthCookie(token),
      },
    }
  );
}
