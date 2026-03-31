import type { Route } from "./+types/system";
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

  // TODO: Fetch system health metrics
  return {
    health: {
      status: "healthy",
      database: "ok",
      storage: "ok",
      lastCheck: new Date().toISOString(),
    },
  };
}

export default function SystemHealth({ loaderData }: Route.ComponentProps) {
  const { health } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">System Health</h1>
        <p className="text-slate-500 mt-1">
          Real-time platform monitoring
        </p>
      </div>

      <div className="bg-white rounded-xl p-6 border border-slate-200">
        <div className="mb-4">
          <h2 className="text-lg font-medium text-slate-900">Status</h2>
          <p className="text-sm text-slate-500 mt-1">
            Last checked: {new Date(health.lastCheck).toLocaleString()}
          </p>
        </div>

        <div className="space-y-3">
          <HealthIndicator label="Overall" status={health.status} />
          <HealthIndicator label="Database" status={health.database} />
          <HealthIndicator label="Storage" status={health.storage} />
        </div>

        <div className="mt-6 pt-6 border-t border-slate-200">
          <p className="text-slate-500">
            Real-time monitoring implementation coming in Phase 2.6
          </p>
        </div>
      </div>
    </div>
  );
}

function HealthIndicator({ label, status }: { label: string; status: string }) {
  const isHealthy = status === "ok" || status === "healthy";
  
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <span
        className={`px-3 py-1 text-xs font-medium rounded-full ${
          isHealthy
            ? "bg-emerald-100 text-emerald-700"
            : "bg-red-100 text-red-700"
        }`}
      >
        {status}
      </span>
    </div>
  );
}
