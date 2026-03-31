import type { Route } from "./+types/index";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";

export async function loader({ request, context }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  
  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/admin/tenants",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
    
    // TODO: Implement tenant listing with pagination and filters
    const tenants = [];
    
    logger.info("Tenants listed successfully", {
      route: "/api/admin/tenants",
      duration_ms: Date.now() - startTime,
      count: tenants.length,
    });
    
    return Response.json({ tenants });
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to list tenants", {
      route: "/api/admin/tenants",
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Failed to list tenants" }, { status: 500 });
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
      // TODO: Implement tenant creation
      logger.info("Tenant creation placeholder", {
        route: "/api/admin/tenants",
        method: "POST",
        duration_ms: Date.now() - startTime,
      });
      
      return Response.json(
        { message: "Tenant creation not yet implemented" },
        { status: 501 }
      );
    }
    
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to process tenant action", {
      route: "/api/admin/tenants",
      method: request.method,
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
