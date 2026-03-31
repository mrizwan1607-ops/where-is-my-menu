import type { Route } from "./+types/$id";
import { requireSuperAdmin } from "~/lib/auth";

export async function loader({ request, context, params }: Route.LoaderArgs) {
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

  const tenantId = params.id;

  // TODO: Fetch tenant details, users, screens, media, usage
  return {
    tenant: {
      id: tenantId,
      name: "Loading...",
    },
    stats: {
      users: 0,
      screens: 0,
      media: 0,
      storageUsed: 0,
    },
  };
}

export default function TenantDetail({ loaderData }: Route.ComponentProps) {
  const { tenant, stats } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">{tenant.name}</h1>
        <p className="text-slate-500 mt-1">
          Tenant ID: {tenant.id}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <StatCard title="Users" value={stats.users} />
        <StatCard title="Screens" value={stats.screens} />
        <StatCard title="Media Files" value={stats.media} />
        <StatCard title="Storage Used" value={`${stats.storageUsed} MB`} />
      </div>

      <div className="bg-white rounded-xl p-6 border border-slate-200">
        <p className="text-slate-500">Tenant detail implementation coming in Phase 2.4</p>
      </div>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: number | string }) {
  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="text-2xl font-semibold text-slate-900 mt-1">{value}</p>
    </div>
  );
}
