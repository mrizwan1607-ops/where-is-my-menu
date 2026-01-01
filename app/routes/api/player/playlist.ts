import type { Route } from "./+types/playlist";
import { getScreen, getPlaylistWithItems } from "~/lib/db";
import { getMediaUrl } from "~/lib/r2";
import type { PlayerPlaylist } from "~/types";

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const screenId = url.searchParams.get("screenId");

  if (!screenId) {
    return Response.json({ error: "Screen ID is required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;

  // Get screen
  const screen = await getScreen(db, screenId);
  if (!screen) {
    return Response.json({ error: "Screen not found" }, { status: 404 });
  }

  // No playlist assigned
  if (!screen.assigned_playlist_id) {
    return Response.json({ playlist: null });
  }

  // Get playlist with items
  const playlist = await getPlaylistWithItems(db, screen.assigned_playlist_id);
  if (!playlist) {
    return Response.json({ playlist: null });
  }

  const playerPlaylist: PlayerPlaylist = {
    playlistId: playlist.id,
    playlistName: playlist.name,
    items: playlist.items.map((item) => ({
      id: item.id,
      mediaId: item.media_id,
      type: item.media.type,
      url: getMediaUrl(item.media.r2_object_key),
      duration_seconds: item.duration_seconds,
      position: item.position,
    })),
    updatedAt: playlist.updated_at,
  };

  return Response.json({ playlist: playerPlaylist });
}
