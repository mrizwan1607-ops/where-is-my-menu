import type { Route } from "./+types/screens";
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

  // TODO: Fetch all screens across all tenants
  return {
    screens: [],
    stats: {
      total: 0,
      online: 0,
      offline: 0,
    },
  };
}

export default function AllScreens({ loaderData }: Route.ComponentProps) {
  const { screens, stats } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">All Screens</h1>
        <p className="text-slate-500 mt-1">
          Cross-tenant screen overview
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard title="Total Screens" value={stats.total} />
        <StatCard title="Online" value={stats.online} />
        <StatCard title="Offline" value={stats.offline} />
      </div>

      <div className="bg-white rounded-xl p-6 border border-slate-200">
        <p className="text-slate-500">Screens overview implementation coming in Phase 2.5</p>
        <p className="text-sm text-slate-400 mt-2">
          Found {screens.length} screens
        </p>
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
