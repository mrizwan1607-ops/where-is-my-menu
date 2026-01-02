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

    // Get tenant info
    const db = context.cloudflare.env.DB;
    const tenant = await db
      .prepare("SELECT * FROM tenants WHERE id = ?")
      .bind(user.tenantId)
      .first<Tenant>();

    return Response.json({
      user,
      tenant: tenant ? { id: tenant.id, name: tenant.name } : null,
    });
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return Response.json({ error: "Authentication failed" }, { status: 401 });
  }
}
