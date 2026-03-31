import type { Route } from "./+types/screens";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";
import { listAllScreensAdmin } from "~/lib/db";

export async function loader({ request, context }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;

  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/admin/screens",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;
    const url = new URL(request.url);

    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10)));
    const search = url.searchParams.get("search") || undefined;
    const status = url.searchParams.get("status") || undefined;
    const tenantId = url.searchParams.get("tenantId") || undefined;

    const result = await listAllScreensAdmin(db, { page, limit, search, status, tenantId });

    // Also get summary stats
    const statsResult = await db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online,
           SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline
         FROM screens`
      )
      .first<{ total: number; online: number; offline: number }>();

    logger.info("Admin screens listed successfully", {
      route: "/api/admin/screens",
      duration_ms: Date.now() - startTime,
      count: result.data.length,
    });

    return Response.json({
      ...result,
      stats: {
        total: statsResult?.total ?? 0,
        online: statsResult?.online ?? 0,
        offline: statsResult?.offline ?? 0,
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;

    logger.error("Failed to list admin screens", {
      route: "/api/admin/screens",
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });

    return Response.json({ error: "Failed to fetch screens" }, { status: 500 });
  }
}
