import type { Route } from "./+types/plans";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";
import { listPlansAdmin, createPlanAdmin, updatePlanAdmin } from "~/lib/db";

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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;
    const plans = await listPlansAdmin(db);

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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;

    if (request.method === "POST") {
      const body = (await request.json()) as {
        id: string;
        name: string;
        storageLimitBytes: number;
        screenLimit: number;
        mediaLimit: number;
        userLimit: number;
      };

      if (!body.id || !body.name) {
        return Response.json(
          { error: "Plan ID and name are required" },
          { status: 400 }
        );
      }

      await createPlanAdmin(db, {
        id: body.id,
        name: body.name,
        storageLimitBytes: body.storageLimitBytes ?? 1073741824,
        screenLimit: body.screenLimit ?? 3,
        mediaLimit: body.mediaLimit ?? 50,
        userLimit: body.userLimit ?? 1,
      });

      logger.info("Plan created", {
        route: "/api/admin/plans",
        method: "POST",
        planId: body.id,
        duration_ms: Date.now() - startTime,
      });

      return Response.json({ success: true, id: body.id }, { status: 201 });
    }

    if (request.method === "PATCH") {
      const body = (await request.json()) as {
        id: string;
        name?: string;
        storageLimitBytes?: number;
        screenLimit?: number;
        mediaLimit?: number;
        userLimit?: number;
      };

      if (!body.id) {
        return Response.json(
          { error: "Plan ID is required" },
          { status: 400 }
        );
      }

      const updated = await updatePlanAdmin(db, body.id, {
        name: body.name,
        storageLimitBytes: body.storageLimitBytes,
        screenLimit: body.screenLimit,
        mediaLimit: body.mediaLimit,
        userLimit: body.userLimit,
      });

      if (!updated) {
        return Response.json(
          { error: "Plan not found or no changes" },
          { status: 404 }
        );
      }

      logger.info("Plan updated", {
        route: "/api/admin/plans",
        method: "PATCH",
        planId: body.id,
        duration_ms: Date.now() - startTime,
      });

      return Response.json({ success: true });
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
