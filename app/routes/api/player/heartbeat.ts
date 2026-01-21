import type { Route } from "./+types/heartbeat";
import {
  updateScreenHeartbeat,
  getScreen,
  getPlaylistWithItems,
} from "~/lib/db";

interface HeartbeatRequest {
  screenId?: string;
  orientation?: "landscape" | "portrait";
  lastPlaylistUpdatedAt?: string;
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const body = (await request.json()) as HeartbeatRequest;

  if (!body.screenId || typeof body.screenId !== "string") {
    return Response.json({ error: "Screen ID is required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;

  // Verify screen exists
  const screen = await getScreen(db, body.screenId);
  if (!screen) {
    return Response.json({ error: "Screen not found" }, { status: 404 });
  }

  // Check if playlist has been updated since client's last known version
  let playlistUpdated = false;
  if (screen.assigned_playlist_id && body.lastPlaylistUpdatedAt) {
    const playlist = await getPlaylistWithItems(
      db,
      screen.assigned_playlist_id,
    );
    if (playlist) {
      const serverUpdatedAt = new Date(playlist.updated_at).getTime();
      const clientUpdatedAt = new Date(body.lastPlaylistUpdatedAt).getTime();
      playlistUpdated = serverUpdatedAt > clientUpdatedAt;
    }
  } else if (screen.assigned_playlist_id && !body.lastPlaylistUpdatedAt) {
    // Client doesn't have playlist yet, needs to fetch
    playlistUpdated = true;
  }

  try {
    await updateScreenHeartbeat(db, body.screenId);
    return Response.json({
      success: true,
      playlistUpdated,
      orientation: body.orientation || "landscape",
    });
  } catch (error) {
    console.error("Failed to update heartbeat:", error);
    return Response.json(
      { error: "Failed to update heartbeat" },
      { status: 500 },
    );
  }
}
