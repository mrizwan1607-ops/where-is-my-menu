import type { Route } from "./+types/$id";
import {
  getScreen,
  updateScreen,
  deleteScreen,
  getPlaylistWithItems,
} from "~/lib/db";
import { getMediaUrl } from "~/lib/r2";
import type { PlayerPlaylist } from "~/types";

export async function loader({ params, context }: Route.LoaderArgs) {
  const { id } = params;
  if (!id) {
    return Response.json({ error: "Screen ID required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;
  const screen = await getScreen(db, id);

  if (!screen) {
    return Response.json({ error: "Screen not found" }, { status: 404 });
  }

  return Response.json({ screen });
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const { id } = params;
  if (!id) {
    return Response.json({ error: "Screen ID required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;

  if (request.method === "PUT") {
    const body = (await request.json()) as {
      name?: string;
      assigned_playlist_id?: string | null;
    };

    const updates: { name?: string; assigned_playlist_id?: string | null } = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length === 0) {
        return Response.json(
          { error: "Screen name cannot be empty" },
          { status: 400 }
        );
      }
      updates.name = body.name.trim();
    }

    if (body.assigned_playlist_id !== undefined) {
      updates.assigned_playlist_id = body.assigned_playlist_id;
    }

    try {
      const screen = await updateScreen(db, id, updates);
      if (!screen) {
        return Response.json({ error: "Screen not found" }, { status: 404 });
      }

      // If playlist assignment changed, notify the screen
      if (body.assigned_playlist_id !== undefined) {
        const doId = context.cloudflare.env.SCREEN_CONNECTION.idFromName(id);
        const stub = context.cloudflare.env.SCREEN_CONNECTION.get(doId);

        if (body.assigned_playlist_id === null) {
          // Screen unassigned
          await stub.fetch(
            new Request("http://internal/broadcast", {
              method: "POST",
              body: JSON.stringify({ type: "screen_unassigned" }),
            })
          );
        } else {
          // New playlist assigned
          const playlist = await getPlaylistWithItems(
            db,
            body.assigned_playlist_id
          );
          if (playlist) {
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

            await stub.fetch(
              new Request("http://internal/broadcast", {
                method: "POST",
                body: JSON.stringify({
                  type: "playlist_updated",
                  playlist: playerPlaylist,
                }),
              })
            );
          }
        }
      }

      return Response.json({ screen });
    } catch (error) {
      console.error("Database error:", error);
      return Response.json(
        { error: "Failed to update screen" },
        { status: 500 }
      );
    }
  }

  if (request.method === "DELETE") {
    try {
      await deleteScreen(db, id);
      return Response.json({ success: true });
    } catch (error) {
      console.error("Database error:", error);
      return Response.json(
        { error: "Failed to delete screen" },
        { status: 500 }
      );
    }
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
