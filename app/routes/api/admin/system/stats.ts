import type { Route } from "./+types/stats";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";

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
    await requireSuperAdmin(request, jwtSecret);
    
    // TODO: Implement platform-wide statistics gathering
    const stats = {
      tenants: {
        total: 0,
        active: 0,
        inactive: 0,
      },
      users: {
        total: 0,
        verified: 0,
        unverified: 0,
      },
      screens: {
        total: 0,
        online: 0,
        offline: 0,
      },
      storage: {
        totalUsed: 0,
        totalLimit: 0,
      },
      media: {
        totalFiles: 0,
        totalSize: 0,
      },
    };
    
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
