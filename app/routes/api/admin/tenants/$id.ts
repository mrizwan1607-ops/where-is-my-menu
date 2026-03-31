import type { Route } from "./+types/$id";
import { requireSuperAdmin } from "~/lib/auth";
import { logger } from "~/lib/logger";
import { getTenantDetailAdmin, updateTenantAdmin, deleteTenantAdmin } from "~/lib/db";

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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;
    const tenantId = params.id;

    const tenant = await getTenantDetailAdmin(db, tenantId);

    if (!tenant) {
      return Response.json({ error: "Tenant not found" }, { status: 404 });
    }

    logger.info("Tenant detail fetched", {
      route: "/api/admin/tenants/:id",
      tenantId,
      duration_ms: Date.now() - startTime,
    });

    return Response.json(tenant);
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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;
    const tenantId = params.id;

    if (request.method === "PATCH" || request.method === "PUT") {
      const body = (await request.json()) as {
        status?: string;
        planId?: string;
        storageLimitOverride?: number;
        screenLimitOverride?: number | null;
        mediaLimitOverride?: number | null;
        name?: string;
      };

      // Validate status if provided
      if (body.status !== undefined && !['active', 'suspended'].includes(body.status)) {
        return Response.json(
          { error: "Invalid status. Must be 'active' or 'suspended'." },
          { status: 400 }
        );
      }

      // Validate planId exists if provided
      if (body.planId !== undefined) {
        const plan = await db
          .prepare("SELECT id FROM plans WHERE id = ?")
          .bind(body.planId)
          .first();
        if (!plan) {
          return Response.json(
            { error: "Plan not found" },
            { status: 400 }
          );
        }
      }

      const updated = await updateTenantAdmin(db, tenantId, body);

      if (!updated) {
        return Response.json({ error: "Tenant not found or no changes" }, { status: 404 });
      }

      logger.info("Tenant updated", {
        route: "/api/admin/tenants/:id",
        method: request.method,
        tenantId,
        duration_ms: Date.now() - startTime,
      });

      const detail = await getTenantDetailAdmin(db, tenantId);
      return Response.json(detail);
    }

    if (request.method === "DELETE") {
      const bucket = context.cloudflare.env.MEDIA_BUCKET;
      const { mediaR2Keys } = await deleteTenantAdmin(db, tenantId);

      // Delete R2 media files
      if (mediaR2Keys.length > 0) {
        const deletePromises = mediaR2Keys.map((key) =>
          bucket.delete(key).catch((err: unknown) => {
            logger.warn("Failed to delete R2 object", {
              route: "/api/admin/tenants/:id",
              r2Key: key,
              error: err instanceof Error ? err.message : String(err),
            });
          })
        );
        await Promise.all(deletePromises);
      }

      logger.info("Tenant deleted", {
        route: "/api/admin/tenants/:id",
        method: "DELETE",
        tenantId,
        mediaDeleted: mediaR2Keys.length,
        duration_ms: Date.now() - startTime,
      });

      return Response.json({ success: true, mediaDeleted: mediaR2Keys.length });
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
