import type { Route } from "./+types/system";
import { requireSuperAdmin } from "~/lib/auth";
import { getPlatformStats, getRecentRegistrations, getScreenActivity } from "~/lib/db";

interface HealthCheck {
  status: string;
  timestamp: string;
  checks: {
    database: { status: string; latency_ms: number };
    storage: { status: string; latency_ms: number };
    workers: { status: string };
  };
  response_time_ms: number;
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  try {
    await requireSuperAdmin(request, jwtSecret, context.cloudflare.env.DB);
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Forbidden", { status: 403 });
  }

  const db = context.cloudflare.env.DB;
  const bucket = context.cloudflare.env.MEDIA_BUCKET;

  // Health checks
  let dbStatus = "ok";
  let dbLatencyMs = 0;
  try {
    const dbStart = Date.now();
    await db.prepare("SELECT 1").first();
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbStatus = "error";
  }

  let r2Status = "ok";
  let r2LatencyMs = 0;
  try {
    const r2Start = Date.now();
    await bucket.list({ limit: 1 });
    r2LatencyMs = Date.now() - r2Start;
  } catch {
    r2Status = "error";
  }

  const overallStatus = dbStatus === "ok" && r2Status === "ok" ? "healthy" : "unhealthy";

  const health: HealthCheck = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    checks: {
      database: { status: dbStatus, latency_ms: dbLatencyMs },
      storage: { status: r2Status, latency_ms: r2LatencyMs },
      workers: { status: "ok" },
    },
    response_time_ms: 0,
  };

  const [stats, recentRegistrations, screenActivity] = await Promise.all([
    getPlatformStats(db),
    getRecentRegistrations(db, 10),
    getScreenActivity(db, 10),
  ]);

  return { health, stats, recentRegistrations, screenActivity };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr + "Z");
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function SystemHealth({ loaderData }: Route.ComponentProps) {
  const { health, stats, recentRegistrations, screenActivity } = loaderData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">System Health</h1>
        <p className="text-slate-500 mt-1">
          Real-time platform monitoring
        </p>
      </div>

      {/* Overall Status */}
      <div className="mb-6">
        <div
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium ${
            health.status === "healthy"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              health.status === "healthy" ? "bg-emerald-500" : "bg-red-500"
            }`}
          />
          System {health.status === "healthy" ? "Healthy" : "Unhealthy"}
        </div>
        <p className="text-xs text-slate-400 mt-2">
          Last checked: {new Date(health.timestamp).toLocaleString()}
        </p>
      </div>

      {/* Health Checks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <HealthCard
          label="Database (D1)"
          status={health.checks.database.status}
          latency={health.checks.database.latency_ms}
        />
        <HealthCard
          label="Storage (R2)"
          status={health.checks.storage.status}
          latency={health.checks.storage.latency_ms}
        />
        <HealthCard
          label="Workers Runtime"
          status={health.checks.workers.status}
        />
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Tenants" value={stats.totalTenants} />
        <StatCard label="Users" value={stats.totalUsers} />
        <StatCard
          label="Screens"
          value={`${stats.screensOnline}/${stats.totalScreens}`}
          sub="online/total"
        />
        <StatCard
          label="Storage"
          value={formatBytes(stats.totalStorageBytes)}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Registrations */}
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Recent Registrations</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {recentRegistrations.length === 0 ? (
              <div className="p-5 text-sm text-slate-400">No registrations yet</div>
            ) : (
              recentRegistrations.map((reg) => (
                <div key={reg.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{reg.name}</p>
                    <p className="text-xs text-slate-500">{reg.email}</p>
                  </div>
                  <span className="text-xs text-slate-400">{timeAgo(reg.created_at)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Screen Activity */}
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Screen Activity</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {screenActivity.length === 0 ? (
              <div className="p-5 text-sm text-slate-400">No screen activity yet</div>
            ) : (
              screenActivity.map((screen) => (
                <div key={screen.id} className="px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        screen.status === "online" ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{screen.name}</p>
                      <p className="text-xs text-slate-500">{screen.tenant_name}</p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">
                    {screen.last_ping ? timeAgo(screen.last_ping) : "never"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function HealthCard({
  label,
  status,
  latency,
}: {
  label: string;
  status: string;
  latency?: number;
}) {
  const isOk = status === "ok";

  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        <span
          className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
            isOk
              ? "bg-emerald-100 text-emerald-700"
              : "bg-red-100 text-red-700"
          }`}
        >
          {isOk ? "Healthy" : "Error"}
        </span>
      </div>
      {latency !== undefined && (
        <p className="text-xs text-slate-400">Latency: {latency}ms</p>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: number | string;
  sub?: string;
}) {
  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 mt-1">{value}</p>
      {sub && <p className="text-xs text-slate-400">{sub}</p>}
    </div>
  );
}
