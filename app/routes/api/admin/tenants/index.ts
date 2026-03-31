import type { Route } from "./+types/index";
import { requireSuperAdmin, hashPassword, generateId } from "~/lib/auth";
import { logger } from "~/lib/logger";
import { listTenantsAdmin, createTenantAdmin } from "~/lib/db";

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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    const db = context.cloudflare.env.DB;
    const url = new URL(request.url);

    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10)));
    const search = url.searchParams.get("search") || undefined;
    const status = url.searchParams.get("status") || undefined;
    const plan = url.searchParams.get("plan") || undefined;

    const result = await listTenantsAdmin(db, { page, limit, search, status, plan });

    logger.info("Tenants listed successfully", {
      route: "/api/admin/tenants",
      duration_ms: Date.now() - startTime,
      count: result.data.length,
    });

    return Response.json(result);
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
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);

    if (request.method === "POST") {
      const db = context.cloudflare.env.DB;
      const body = (await request.json()) as {
        name: string;
        planId: string;
        adminEmail: string;
        adminPassword: string;
        adminName: string;
      };

      if (!body.name || !body.adminEmail || !body.adminPassword || !body.adminName) {
        return Response.json(
          { error: "Name, admin email, admin password, and admin name are required" },
          { status: 400 }
        );
      }

      // Check if email already exists
      const existingUser = await db
        .prepare("SELECT id FROM users WHERE email = ?")
        .bind(body.adminEmail.toLowerCase())
        .first();
      if (existingUser) {
        return Response.json(
          { error: "Admin email already registered" },
          { status: 409 }
        );
      }

      const tenantId = generateId();
      const adminUserId = generateId();
      const adminPasswordHash = await hashPassword(body.adminPassword);

      await createTenantAdmin(db, {
        tenantId,
        name: body.name,
        planId: body.planId || "free",
        adminUserId,
        adminEmail: body.adminEmail,
        adminPasswordHash,
        adminName: body.adminName,
      });

      logger.info("Tenant created successfully", {
        route: "/api/admin/tenants",
        method: "POST",
        tenantId,
        duration_ms: Date.now() - startTime,
      });

      return Response.json(
        { id: tenantId, name: body.name, adminUserId },
        { status: 201 }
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
