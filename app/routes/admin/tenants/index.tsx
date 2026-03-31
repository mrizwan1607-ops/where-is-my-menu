import type { Route } from "./+types/index";
import { requireSuperAdmin } from "~/lib/auth";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret);
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Forbidden", { status: 403 });
  }

  // TODO: Fetch tenants list
  return {
    tenants: [],
  };
}

export default function TenantsList({ loaderData }: Route.ComponentProps) {
  const { tenants } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">Tenants</h1>
        <p className="text-slate-500 mt-1">
          Manage all tenant organizations
        </p>
      </div>

      <div className="bg-white rounded-xl p-6 border border-slate-200">
        <p className="text-slate-500">Tenant list implementation coming in Phase 2.4</p>
        <p className="text-sm text-slate-400 mt-2">
          Found {tenants.length} tenants
        </p>
      </div>
    </div>
  );
}
