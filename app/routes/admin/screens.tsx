import { useState } from "react";
import { useNavigate } from "react-router";
import type { Route } from "./+types/screens";
import { requireSuperAdmin } from "~/lib/auth";
import { listAllScreensAdmin } from "~/lib/db";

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
  const url = new URL(request.url);

  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10)));
  const search = url.searchParams.get("search") || undefined;
  const status = url.searchParams.get("status") || undefined;
  const tenantId = url.searchParams.get("tenantId") || undefined;

  const result = await listAllScreensAdmin(db, { page, limit, search, status, tenantId });

  // Stats
  const statsResult = await db
    .prepare(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online,
         SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline
       FROM screens`
    )
    .first<{ total: number; online: number; offline: number }>();

  return {
    ...result,
    stats: {
      total: statsResult?.total ?? 0,
      online: statsResult?.online ?? 0,
      offline: statsResult?.offline ?? 0,
    },
    filters: { search: search || "", status: status || "", tenantId: tenantId || "" },
  };
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "never";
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

export default function AllScreens({ loaderData }: Route.ComponentProps) {
  const { data: screens, total, page, totalPages, stats, filters } = loaderData;
  const navigate = useNavigate();
  const [search, setSearch] = useState(filters.search);
  const [statusFilter, setStatusFilter] = useState(filters.status);

  const applyFilters = (overrides: Record<string, string> = {}) => {
    const params = new URLSearchParams();
    const s = overrides.search ?? search;
    const st = overrides.status ?? statusFilter;
    if (s) params.set("search", s);
    if (st) params.set("status", st);
    navigate(`/admin/screens?${params.toString()}`);
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">All Screens</h1>
        <p className="text-slate-500 mt-1">
          Cross-tenant screen overview
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl p-5 border border-slate-200">
          <p className="text-sm text-slate-500">Total Screens</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{stats.total}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-slate-200">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <p className="text-sm text-slate-500">Online</p>
          </div>
          <p className="text-2xl font-semibold text-emerald-600 mt-1">{stats.online}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-slate-200">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-slate-300" />
            <p className="text-sm text-slate-500">Offline</p>
          </div>
          <p className="text-2xl font-semibold text-slate-400 mt-1">{stats.offline}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyFilters();
          }}
          className="flex-1 min-w-[200px]"
        >
          <input
            type="text"
            placeholder="Search by screen or tenant name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </form>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            applyFilters({ status: e.target.value });
          }}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Statuses</option>
          <option value="online">Online</option>
          <option value="offline">Offline</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-5 py-3 font-medium text-slate-600">Screen</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Tenant</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Status</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Last Ping</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Playlist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {screens.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                    No screens found
                  </td>
                </tr>
              ) : (
                screens.map((screen) => (
                  <tr key={screen.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{screen.name}</p>
                      <p className="text-xs text-slate-400 font-mono">{screen.id.slice(0, 12)}...</p>
                    </td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => navigate(`/admin/tenants/${screen.tenant_id}`)}
                        className="text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        {screen.tenant_name}
                      </button>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium ${
                          screen.status === "online"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            screen.status === "online" ? "bg-emerald-500" : "bg-slate-300"
                          }`}
                        />
                        {screen.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-500">
                      {timeAgo(screen.last_ping)}
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-600">
                      {screen.playlist_name || (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Page {page} of {totalPages} ({total} total)
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const params = new URLSearchParams(window.location.search);
                  params.set("page", String(page - 1));
                  navigate(`/admin/screens?${params.toString()}`);
                }}
                disabled={page <= 1}
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => {
                  const params = new URLSearchParams(window.location.search);
                  params.set("page", String(page + 1));
                  navigate(`/admin/screens?${params.toString()}`);
                }}
                disabled={page >= totalPages}
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
