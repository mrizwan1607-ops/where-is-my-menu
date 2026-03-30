import type { Route } from "./+types/me";
import { requireAuth } from "~/lib/auth";
import type { Tenant } from "~/types";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    const { user } = await requireAuth(request, jwtSecret);

    // Get full user info from database to get email_verified status
    const db = context.cloudflare.env.DB;
    const dbUser = await db
      .prepare("SELECT email_verified, created_at FROM users WHERE id = ?")
      .bind(user.id)
      .first<{ email_verified: number; created_at: string }>();

    // Get tenant info
    const tenant = await db
      .prepare("SELECT * FROM tenants WHERE id = ?")
      .bind(user.tenantId)
      .first<Tenant>();

    return Response.json({
      user: {
        ...user,
        emailVerified: dbUser?.email_verified === 1,
        createdAt: dbUser?.created_at,
      },
      tenant: tenant ? { id: tenant.id, name: tenant.name } : null,
    });
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return Response.json({ error: "Authentication failed" }, { status: 401 });
  }
}
