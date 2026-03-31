import type { Route } from "./+types/stats";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";
import { getPlatformStats, getRecentRegistrations, getScreenActivity } from "~/lib/db";

export async function loader({ request, context }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;

  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/admin/system/stats",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;

    const [stats, recentRegistrations, screenActivity] = await Promise.all([
      getPlatformStats(db),
      getRecentRegistrations(db, 10),
      getScreenActivity(db, 10),
    ]);

    stats.recentRegistrations = recentRegistrations;
    stats.screenActivity = screenActivity;

    logger.info("System stats fetched successfully", {
      route: "/api/admin/system/stats",
      duration_ms: Date.now() - startTime,
    });

    return Response.json(stats);
  } catch (error) {
    if (error instanceof Response) return error;

    logger.error("Failed to fetch system stats", {
      route: "/api/admin/system/stats",
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });

    return Response.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
