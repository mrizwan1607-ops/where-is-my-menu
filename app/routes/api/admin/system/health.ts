import type { Route } from "./+types/health";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";

export async function loader({ request, context }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  
  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/admin/system/health",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
    
    const db = context.cloudflare.env.DB;
    
    // Basic database health check
    let dbStatus = "ok";
    try {
      await db.prepare("SELECT 1").first();
    } catch {
      dbStatus = "error";
    }
    
    // TODO: Add more health checks (R2 storage, worker metrics, etc.)
    const health = {
      status: dbStatus === "ok" ? "healthy" : "unhealthy",
      timestamp: new Date().toISOString(),
      checks: {
        database: dbStatus,
        storage: "ok", // Placeholder
        api: "ok",
      },
      uptime: process.uptime ? Math.floor(process.uptime()) : 0,
    };
    
    logger.info("System health checked", {
      route: "/api/admin/system/health",
      duration_ms: Date.now() - startTime,
      status: health.status,
    });
    
    return Response.json(health);
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to check system health", {
      route: "/api/admin/system/health",
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json(
      {
        status: "error",
        timestamp: new Date().toISOString(),
        error: "Health check failed",
      },
      { status: 500 }
    );
  }
}
