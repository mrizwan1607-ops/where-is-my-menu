import type { Route } from "./+types/plans";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";

export async function loader({ request, context }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  
  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/admin/plans",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
    
    // TODO: Implement plan definitions fetching
    const plans = [];
    
    logger.info("Plans listed successfully", {
      route: "/api/admin/plans",
      duration_ms: Date.now() - startTime,
      count: plans.length,
    });
    
    return Response.json({ plans });
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to list plans", {
      route: "/api/admin/plans",
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Failed to fetch plans" }, { status: 500 });
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
    
    if (request.method === "POST") {
      // TODO: Implement plan creation
      logger.info("Plan creation placeholder", {
        route: "/api/admin/plans",
        method: "POST",
        duration_ms: Date.now() - startTime,
      });
      
      return Response.json(
        { message: "Plan creation not yet implemented" },
        { status: 501 }
      );
    }
    
    if (request.method === "PATCH") {
      // TODO: Implement plan update
      logger.info("Plan update placeholder", {
        route: "/api/admin/plans",
        method: "PATCH",
        duration_ms: Date.now() - startTime,
      });
      
      return Response.json(
        { message: "Plan update not yet implemented" },
        { status: 501 }
      );
    }
    
    if (request.method === "DELETE") {
      // TODO: Implement plan deletion
      logger.info("Plan deletion placeholder", {
        route: "/api/admin/plans",
        method: "DELETE",
        duration_ms: Date.now() - startTime,
      });
      
      return Response.json(
        { message: "Plan deletion not yet implemented" },
        { status: 501 }
      );
    }
    
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to process plan action", {
      route: "/api/admin/plans",
      method: request.method,
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
