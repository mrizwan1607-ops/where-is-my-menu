import type { Route } from "./+types/manifest";
import { getScreen, getPlaylistWithItems } from "~/lib/db";
import { getMediaUrl } from "~/lib/r2";

interface ManifestFile {
  mediaId: string;
  url: string;
  type: "image" | "video";
  filename: string;
  sizeBytes: number;
}

interface ManifestResponse {
  screenId: string;
  playlistId: string | null;
  playlistUpdatedAt: string | null;
  manifestVersion: string;
  files: ManifestFile[];
  totalSizeBytes: number;
}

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
    const response: ManifestResponse = {
      screenId,
      playlistId: null,
      playlistUpdatedAt: null,
      manifestVersion: "0",
      files: [],
      totalSizeBytes: 0,
    };
    return Response.json(response);
  }

  // Get playlist with items
  const playlist = await getPlaylistWithItems(db, screen.assigned_playlist_id);
  if (!playlist) {
    const response: ManifestResponse = {
      screenId,
      playlistId: null,
      playlistUpdatedAt: null,
      manifestVersion: "0",
      files: [],
      totalSizeBytes: 0,
    };
    return Response.json(response);
  }

  // Build manifest files list
  const files: ManifestFile[] = playlist.items.map((item) => ({
    mediaId: item.media_id,
    url: getMediaUrl(item.media.r2_object_key),
    type: item.media.type,
    filename: item.media.filename,
    sizeBytes: item.media.size_bytes,
  }));

  const totalSizeBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  // Use playlist updated_at timestamp as manifest version
  const manifestVersion = new Date(playlist.updated_at).getTime().toString();

  const response: ManifestResponse = {
    screenId,
    playlistId: playlist.id,
    playlistUpdatedAt: playlist.updated_at,
    manifestVersion,
    files,
    totalSizeBytes,
  };

  return Response.json(response);
}
