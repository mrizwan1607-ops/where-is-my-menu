import type { Route } from "./+types/login";
import { verifyPassword, signJWT, setAuthCookie } from "~/lib/auth";
import type { User, Tenant } from "~/types";

interface LoginRequest {
  email: string;
  password: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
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

  const db = context.cloudflare.env.DB;

  // Find user by email
  const user = await db
    .prepare("SELECT * FROM users WHERE email = ?")
    .bind(email.toLowerCase())
    .first<User>();

  if (!user) {
    return Response.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  // Verify password
  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    return Response.json(
      { error: "Invalid email or password" },
      { status: 401 }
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
