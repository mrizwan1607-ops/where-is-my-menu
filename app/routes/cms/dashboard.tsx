import type { Route } from "./+types/dashboard";
import { Link } from "react-router";
import { requireAuth } from "~/lib/auth";
import { getTenantStorageUsage } from "~/lib/db";

export async function loader({ request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  let tenantId: string;
  try {
    const { user } = await requireAuth(request, jwtSecret);
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Unauthorized", { status: 401 });
  }

  const db = context.cloudflare.env.DB;

  const [mediaCount, playlistCount, screenCount, onlineScreens, storageUsage] =
    await Promise.all([
      db
        .prepare("SELECT COUNT(*) as count FROM media WHERE tenant_id = ?")
        .bind(tenantId)
        .first<{ count: number }>(),
      db
        .prepare("SELECT COUNT(*) as count FROM playlists WHERE tenant_id = ?")
        .bind(tenantId)
        .first<{ count: number }>(),
      db
        .prepare("SELECT COUNT(*) as count FROM screens WHERE tenant_id = ?")
        .bind(tenantId)
        .first<{ count: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) as count FROM screens WHERE tenant_id = ? AND status = 'online'",
        )
        .bind(tenantId)
        .first<{ count: number }>(),
      getTenantStorageUsage(db, tenantId),
    ]);

  return {
    stats: {
      media: mediaCount?.count || 0,
      playlists: playlistCount?.count || 0,
      screens: screenCount?.count || 0,
      onlineScreens: onlineScreens?.count || 0,
    },
    storage: {
      usedBytes: storageUsage.storage_used_bytes,
      limitBytes: storageUsage.storage_limit_bytes,
    },
  };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[i]}`;
}

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  const { stats, storage } = loaderData;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 mt-1">
          Overview of your digital signage system
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatsCard
          title="Media Files"
          value={stats.media}
          icon={
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          }
          link="/cms/media"
        />
        <StatsCard
          title="Playlists"
          value={stats.playlists}
          icon={
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 6h16M4 10h16M4 14h16M4 18h16"
              />
            </svg>
          }
          link="/cms/playlists"
        />
        <StatsCard
          title="Total Screens"
          value={stats.screens}
          icon={
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          }
          link="/cms/screens"
        />
        <StatsCard
          title="Online Now"
          value={stats.onlineScreens}
          icon={
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.829a5 5 0 010-7.07m7.072 0a5 5 0 010 7.07M13 12a1 1 0 11-2 0 1 1 0 012 0z"
              />
            </svg>
          }
          link="/cms/screens"
          highlight={stats.onlineScreens > 0}
        />
      </div>

      {/* Storage Usage */}
      <StorageCard usedBytes={storage.usedBytes} limitBytes={storage.limitBytes} />

      {/* Quick Actions */}
      <div className="bg-white rounded-xl p-6 border border-slate-200">
        <h2 className="text-lg font-medium text-slate-900 mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link
            to="/cms/media"
            className="flex items-center gap-4 p-4 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors group"
          >
            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-slate-200 transition-colors">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                />
              </svg>
            </div>
            <div>
              <p className="font-medium text-slate-900">Upload Media</p>
              <p className="text-sm text-slate-500">Add images and videos</p>
            </div>
          </Link>

          <Link
            to="/cms/playlists"
            className="flex items-center gap-4 p-4 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors group"
          >
            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-slate-200 transition-colors">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
                />
              </svg>
            </div>
            <div>
              <p className="font-medium text-slate-900">Create Playlist</p>
              <p className="text-sm text-slate-500">Organize your content</p>
            </div>
          </Link>

          <Link
            to="/cms/pair"
            className="flex items-center gap-4 p-4 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors group"
          >
            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-slate-200 transition-colors">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                />
              </svg>
            </div>
            <div>
              <p className="font-medium text-slate-900">Pair Screen</p>
              <p className="text-sm text-slate-500">Connect a new display</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}

function StorageCard({
  usedBytes,
  limitBytes,
}: {
  usedBytes: number;
  limitBytes: number;
}) {
  const percentage =
    limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 100)) : 0;
  const barColor =
    percentage >= 90
      ? "bg-red-500"
      : percentage >= 70
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200 mb-8">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
              />
            </svg>
          </div>
          <div>
            <p className="text-sm text-slate-500">Storage Used</p>
            <p className="text-lg font-semibold text-slate-900">
              {formatBytes(usedBytes)}{" "}
              <span className="text-sm font-normal text-slate-400">
                / {formatBytes(limitBytes)}
              </span>
            </p>
          </div>
        </div>
        <span
          className={`text-sm font-medium ${percentage >= 90 ? "text-red-600" : percentage >= 70 ? "text-amber-600" : "text-slate-500"}`}
        >
          {percentage}%
        </span>
      </div>
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function StatsCard({
  title,
  value,
  icon,
  link,
  highlight = false,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  link: string;
  highlight?: boolean;
}) {
  return (
    <Link
      to={link}
      className="bg-white rounded-xl p-5 border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all group"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p
            className={`text-2xl font-semibold mt-1 ${highlight ? "text-emerald-600" : "text-slate-900"}`}
          >
            {value}
          </p>
        </div>
        <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 group-hover:bg-slate-200 transition-colors">
          {icon}
        </div>
      </div>
    </Link>
  );
}
