import type { Route } from "./+types/screens";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";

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
    await requireSuperAdmin(request, jwtSecret);
    
    // TODO: Implement cross-tenant screen queries with filters
    const screens = [];
    
    logger.info("Admin screens listed successfully", {
      route: "/api/admin/screens",
      duration_ms: Date.now() - startTime,
      count: screens.length,
    });
    
    return Response.json({
      screens,
      stats: {
        total: 0,
        online: 0,
        offline: 0,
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
