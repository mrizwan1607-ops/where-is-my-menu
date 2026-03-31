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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;
    const bucket = context.cloudflare.env.MEDIA_BUCKET;

    // Database health check
    let dbStatus = "ok";
    let dbLatencyMs = 0;
    try {
      const dbStart = Date.now();
      await db.prepare("SELECT 1").first();
      dbLatencyMs = Date.now() - dbStart;
    } catch {
      dbStatus = "error";
    }

    // R2 storage health check
    let r2Status = "ok";
    let r2LatencyMs = 0;
    try {
      const r2Start = Date.now();
      await bucket.list({ limit: 1 });
      r2LatencyMs = Date.now() - r2Start;
    } catch {
      r2Status = "error";
    }

    // Workers runtime is healthy if we got this far
    const workersStatus = "ok";

    const overallStatus =
      dbStatus === "ok" && r2Status === "ok" ? "healthy" : "unhealthy";

    const health = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      checks: {
        database: {
          status: dbStatus,
          latency_ms: dbLatencyMs,
        },
        storage: {
          status: r2Status,
          latency_ms: r2LatencyMs,
        },
        workers: {
          status: workersStatus,
        },
      },
      response_time_ms: Date.now() - startTime,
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
