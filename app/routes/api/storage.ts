import type { Route } from "./+types/storage";
import { requireAuth } from "~/lib/auth";
import { getTenantStorageUsage } from "~/lib/db";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  let tenantId: string;
  try {
    const { user } = await requireAuth(request, jwtSecret);
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = context.cloudflare.env.DB;
  const usage = await getTenantStorageUsage(db, tenantId);

  const usedPercentage =
    usage.storage_limit_bytes > 0
      ? Math.round(
          (usage.storage_used_bytes / usage.storage_limit_bytes) * 100
        )
      : 0;

  return Response.json({
    used_bytes: usage.storage_used_bytes,
    limit_bytes: usage.storage_limit_bytes,
    used_percentage: usedPercentage,
  });
}
