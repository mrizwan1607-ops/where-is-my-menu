import {
  type RouteConfig,
  route,
  index,
  layout,
  prefix,
} from "@react-router/dev/routes";

export default [
  // Landing page redirects to CMS
  index("routes/_index.tsx"),

  // Auth routes
  route("login", "routes/login.tsx"),
  route("register", "routes/register.tsx"),
  route("forgot-password", "routes/forgot-password.tsx"),
  route("reset-password", "routes/reset-password.tsx"),

  // Admin routes (super admin only)
  layout("routes/admin/_layout.tsx", [
    route("admin", "routes/admin/index.tsx"),
    route("admin/tenants", "routes/admin/tenants/index.tsx"),
    route("admin/tenants/:id", "routes/admin/tenants/$id.tsx"),
    route("admin/screens", "routes/admin/screens.tsx"),
    route("admin/system", "routes/admin/system.tsx"),
    route("admin/plans", "routes/admin/plans.tsx"),
    route("admin/play-requests", "routes/admin/play-requests.tsx"),
    route("admin/play-requests/:id", "routes/admin/play-requests.$id.tsx"),
  ]),

  // CMS routes
  layout("routes/cms/_layout.tsx", [
    route("cms", "routes/cms/dashboard.tsx"),
    route("cms/media", "routes/cms/media.tsx"),
    route("cms/playlists", "routes/cms/playlists.tsx"),
    route("cms/playlists/:id", "routes/cms/playlists.$id.tsx"),
    route("cms/screens", "routes/cms/screens.tsx"),
    route("cms/billboards", "routes/cms/billboards.tsx"),
    route("cms/billboards/create", "routes/cms/billboards.create.tsx"),
    route("cms/billboards/:id/edit", "routes/cms/billboards.$id.edit.tsx"),
    route("cms/billboards/:id", "routes/cms/billboards.$id.tsx"),
    route("cms/pair", "routes/cms/pair.tsx"),
  ]),

  // Player routes
  layout("routes/player/_layout.tsx", [
    route("player", "routes/player/index.tsx"),
    route("player/pair", "routes/player/pair.tsx"),
  ]),

  // Ad Bidding - Public User Flow
  ...prefix("bidding", [
    route("", "routes/bidding/index.tsx"),
    route(":id", "routes/bidding/$id.tsx"),
    route(":id/preview", "routes/bidding/$id.preview.tsx"),
    route(":id/submit", "routes/bidding/$id.submit.tsx"),
  ]),

  // API routes
  ...prefix("api", [
    // Auth
    route("auth/register", "routes/api/auth/register.ts"),
    route("auth/login", "routes/api/auth/login.ts"),
    route("auth/logout", "routes/api/auth/logout.ts"),
    route("auth/me", "routes/api/auth/me.ts"),

    // Auth (additional)
    route("auth/verify", "routes/api/auth/verify.ts"),
    route("auth/forgot-password", "routes/api/auth/forgot-password.ts"),
    route("auth/reset-password", "routes/api/auth/reset-password.ts"),
    route("auth/send-verification", "routes/api/auth/send-verification.ts"),

    // Admin
    route("admin/tenants", "routes/api/admin/tenants/index.ts"),
    route("admin/tenants/:id", "routes/api/admin/tenants/$id.ts"),
    route("admin/tenants/:id/reset-password", "routes/api/admin/tenants/$id.reset-password.ts"),
    route("admin/tenants/:id/force-logout", "routes/api/admin/tenants/$id.force-logout.ts"),
    route("admin/screens", "routes/api/admin/screens.ts"),
    route("admin/system/stats", "routes/api/admin/system/stats.ts"),
    route("admin/system/health", "routes/api/admin/system/health.ts"),
    route("admin/plans", "routes/api/admin/plans.ts"),

    // Storage
    route("storage", "routes/api/storage.ts"),

    // Media
    route("media", "routes/api/media/list.ts"),
    route("media/upload", "routes/api/media/upload.ts"),
    route("media/:id/delete", "routes/api/media/$id.delete.ts"),
    route("media/file/*", "routes/api/media/file.$.ts"),

    // Playlists
    route("playlists", "routes/api/playlists/index.ts"),
    route("playlists/:id", "routes/api/playlists/$id.ts"),
    route("playlists/:id/items", "routes/api/playlists/$id.items.ts"),

    // Screens
    route("screens", "routes/api/screens/index.ts"),
    route("screens/pair", "routes/api/screens/pair.ts"),
    route("screens/:id", "routes/api/screens/$id.ts"),

    // Player
    route("player/register", "routes/api/player/register.ts"),
    route("player/status", "routes/api/player/status.ts"),
    route("player/playlist", "routes/api/player/playlist.ts"),
    route("player/manifest", "routes/api/player/manifest.ts"),
    route("player/heartbeat", "routes/api/player/heartbeat.ts"),
    route("player/ws", "routes/api/player/ws.ts"),
  ]),
] satisfies RouteConfig;
