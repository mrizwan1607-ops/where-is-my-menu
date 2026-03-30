import type { Route } from "./+types/index";
import { requireAuth } from "~/lib/auth";
import { listScreens, parsePagination } from "~/lib/db";
import { logger } from "~/lib/logger";

export async function loader({ request, context }: Route.LoaderArgs) {
  const startTime = Date.now();
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  
  if (!jwtSecret) {
    logger.error("JWT_SECRET not configured", {
      route: "/api/screens",
    });
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    const { user } = await requireAuth(request, jwtSecret);
    const db = context.cloudflare.env.DB;
    const url = new URL(request.url);
    const pagination = parsePagination(url);
    const result = await listScreens(db, user.tenantId, pagination);
    
    logger.info("Screens listed successfully", {
      route: "/api/screens",
      tenantId: user.tenantId,
      userId: user.userId,
      duration_ms: Date.now() - startTime,
      count: result.screens.length,
    });
    
    return Response.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    
    logger.error("Failed to fetch screens", {
      route: "/api/screens",
      duration_ms: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    
    return Response.json({ error: "Failed to fetch screens" }, { status: 500 });
  }
}
