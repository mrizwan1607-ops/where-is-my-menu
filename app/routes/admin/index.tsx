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

  // TODO: Fetch platform-wide statistics
  return {
    stats: {
      totalTenants: 0,
      totalUsers: 0,
      totalScreens: 0,
      totalStorage: 0,
    },
  };
}

export default function AdminDashboard({ loaderData }: Route.ComponentProps) {
  const { stats } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">System Dashboard</h1>
        <p className="text-slate-500 mt-1">
          Platform-wide overview and statistics
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Tenants" value={stats.totalTenants} />
        <StatCard title="Total Users" value={stats.totalUsers} />
        <StatCard title="Total Screens" value={stats.totalScreens} />
        <StatCard title="Storage Used" value={`${stats.totalStorage} GB`} />
      </div>

      <div className="mt-8 bg-white rounded-xl p-6 border border-slate-200">
        <p className="text-slate-500">Dashboard implementation coming in Phase 2.3</p>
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
