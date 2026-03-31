import type { Route } from "./+types/$id";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  
  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/admin/tenants/:id",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
    
    const tenantId = params.id;
    
    // TODO: Implement tenant detail fetching
    logger.info("Tenant detail fetch placeholder", {
      route: "/api/admin/tenants/:id",
      tenantId,
      duration_ms: Date.now() - startTime,
    });
    
    return Response.json({
      tenant: {
        id: tenantId,
        name: "Placeholder",
      },
      users: [],
      screens: [],
      media: [],
      usage: {
        storage: 0,
        bandwidth: 0,
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to fetch tenant detail", {
      route: "/api/admin/tenants/:id",
      tenantId: params.id,
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Failed to fetch tenant" }, { status: 500 });
  }
}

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
    await requireSuperAdmin(request, jwtSecret);
    
    const tenantId = params.id;
    
    if (request.method === "PATCH") {
      // TODO: Implement tenant update
      logger.info("Tenant update placeholder", {
        route: "/api/admin/tenants/:id",
        method: "PATCH",
        tenantId,
        duration_ms: Date.now() - startTime,
      });
      
      return Response.json(
        { message: "Tenant update not yet implemented" },
        { status: 501 }
      );
    }
    
    if (request.method === "DELETE") {
      // TODO: Implement tenant deletion
      logger.info("Tenant deletion placeholder", {
        route: "/api/admin/tenants/:id",
        method: "DELETE",
        tenantId,
        duration_ms: Date.now() - startTime,
      });
      
      return Response.json(
        { message: "Tenant deletion not yet implemented" },
        { status: 501 }
      );
    }
    
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to process tenant action", {
      route: "/api/admin/tenants/:id",
      tenantId: params.id,
      method: request.method,
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
