import type { Route } from "./+types/$id.items";
import {
  getPlaylist,
  updatePlaylistItems,
  listScreens,
  getPlaylistWithItems,
} from "~/lib/db";
import { getMediaUrl } from "~/lib/r2";
import type { PlayerPlaylist } from "~/types";

interface PlaylistItemInput {
  media_id: string;
  duration_seconds: number;
  position: number;
}

export async function action({ request, params, context }: Route.ActionArgs) {
  if (request.method !== "PUT") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const { id } = params;
  if (!id) {
    return Response.json({ error: "Playlist ID required" }, { status: 400 });
  }

  const body = (await request.json()) as { items?: PlaylistItemInput[] };

  if (!Array.isArray(body.items)) {
    return Response.json({ error: "Items array is required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;

  // Verify playlist exists
  const playlist = await getPlaylist(db, id);
  if (!playlist) {
    return Response.json({ error: "Playlist not found" }, { status: 404 });
  }

  try {
    await updatePlaylistItems(db, id, body.items);

    // Notify all screens with this playlist assigned
    const screens = await listScreens(db);
    const affectedScreens = screens.filter(
      (s) => s.assigned_playlist_id === id
    );

    if (affectedScreens.length > 0) {
      const updatedPlaylist = await getPlaylistWithItems(db, id);

      if (updatedPlaylist) {
        const playerPlaylist: PlayerPlaylist = {
          playlistId: updatedPlaylist.id,
          playlistName: updatedPlaylist.name,
          items: updatedPlaylist.items.map((item) => ({
            id: item.id,
            mediaId: item.media_id,
            type: item.media.type,
            url: getMediaUrl(item.media.r2_object_key),
            duration_seconds: item.duration_seconds,
            position: item.position,
          })),
          updatedAt: updatedPlaylist.updated_at,
        };

        // Broadcast to affected screens
        for (const screen of affectedScreens) {
          try {
            const doId = context.cloudflare.env.SCREEN_CONNECTION.idFromName(
              screen.id
            );
            const stub = context.cloudflare.env.SCREEN_CONNECTION.get(doId);
            await stub.fetch(
              new Request("http://internal/broadcast", {
                method: "POST",
                body: JSON.stringify({
                  type: "playlist_updated",
                  playlist: playerPlaylist,
                }),
              })
            );
          } catch (error) {
            console.error(`Failed to notify screen ${screen.id}:`, error);
          }
        }
      }
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error("Database error:", error);
    return Response.json(
      { error: "Failed to update playlist items" },
      { status: 500 }
    );
  }
}
