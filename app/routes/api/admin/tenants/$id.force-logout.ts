import type { Route } from "./+types/$id.force-logout";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";
import { forceLogoutUserAdmin } from "~/lib/db";

export async function action({ request, context, params }: Route.ActionArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;

  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    if (request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    const db = context.cloudflare.env.DB;
    const body = (await request.json()) as { userId: string };

    if (!body.userId) {
      return Response.json({ error: "userId is required" }, { status: 400 });
    }

    // Verify user belongs to this tenant
    const user = await db
      .prepare("SELECT id, tenant_id FROM users WHERE id = ? AND tenant_id = ?")
      .bind(body.userId, params.id)
      .first<{ id: string; tenant_id: string }>();

    if (!user) {
      return Response.json({ error: "User not found in this tenant" }, { status: 404 });
    }

    await forceLogoutUserAdmin(db, body.userId);

    logger.info("User force logged out by admin", {
      route: "/api/admin/tenants/:id/force-logout",
      tenantId: params.id,
      userId: body.userId,
      duration_ms: Date.now() - startTime,
    });

    return Response.json({
      success: true,
      message: "User sessions invalidated.",
    });
  } catch (error) {
    if (error instanceof Response) return error;

    logger.error("Failed to force logout user", {
      route: "/api/admin/tenants/:id/force-logout",
      tenantId: params.id,
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });

    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
