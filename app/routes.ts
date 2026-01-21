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

  // CMS routes
  layout("routes/cms/_layout.tsx", [
    route("cms", "routes/cms/dashboard.tsx"),
    route("cms/media", "routes/cms/media.tsx"),
    route("cms/playlists", "routes/cms/playlists.tsx"),
    route("cms/playlists/:id", "routes/cms/playlists.$id.tsx"),
    route("cms/screens", "routes/cms/screens.tsx"),
    route("cms/pair", "routes/cms/pair.tsx"),
  ]),

  // Player routes
  layout("routes/player/_layout.tsx", [
    route("player", "routes/player/index.tsx"),
    route("player/pair", "routes/player/pair.tsx"),
  ]),

  // API routes
  ...prefix("api", [
    // Auth
    route("auth/register", "routes/api/auth/register.ts"),
    route("auth/login", "routes/api/auth/login.ts"),
    route("auth/logout", "routes/api/auth/logout.ts"),
    route("auth/me", "routes/api/auth/me.ts"),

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
