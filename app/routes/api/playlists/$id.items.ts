import type { Route } from "./+types/$id.items";
import { requireAuth } from "~/lib/auth";
import {
  getPlaylist,
  updatePlaylistItems,
  getPlaylistWithItems,
} from "~/lib/db";

export async function action({ params, request, context }: Route.ActionArgs) {
  if (request.method !== "PUT") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  let tenantId: string;
  try {
    const { user } = await requireAuth(request, jwtSecret);
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = context.cloudflare.env.DB;

  // Check playlist exists and belongs to tenant
  const playlist = await getPlaylist(db, params.id, tenantId);
  if (!playlist) {
    return Response.json({ error: "Playlist not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    items: Array<{
      media_id: string;
      duration_seconds: number;
      position: number;
    }>;
  };

  if (!Array.isArray(body.items)) {
    return Response.json({ error: "Items array is required" }, { status: 400 });
  }

  await updatePlaylistItems(db, params.id, body.items);

  // Notify connected screens about playlist update
  const updatedPlaylist = await getPlaylistWithItems(db, params.id, tenantId);

  // Find screens using this playlist and notify them
  const screensResult = await db
    .prepare(
      "SELECT id FROM screens WHERE assigned_playlist_id = ? AND tenant_id = ?"
    )
    .bind(params.id, tenantId)
    .all<{ id: string }>();

  for (const screen of screensResult.results) {
    try {
      const screenDoId = context.cloudflare.env.SCREEN_CONNECTION.idFromName(
        screen.id
      );
      const screenDo = context.cloudflare.env.SCREEN_CONNECTION.get(screenDoId);
      await screenDo.fetch(
        new Request("http://internal/notify", {
          method: "POST",
          body: JSON.stringify({
            type: "playlist_updated",
            playlist: updatedPlaylist
              ? {
                  playlistId: updatedPlaylist.id,
                  playlistName: updatedPlaylist.name,
                  items: updatedPlaylist.items.map((item) => ({
                    id: item.id,
                    mediaId: item.media_id,
                    type: item.media.type,
                    url: `/api/media/file/${item.media.r2_object_key}`,
                    duration_seconds: item.duration_seconds,
                    position: item.position,
                  })),
                  updatedAt: updatedPlaylist.updated_at,
                }
              : null,
          }),
        })
      );
    } catch (error) {
      console.error(`Failed to notify screen ${screen.id}:`, error);
    }
  }

  return Response.json({ playlist: updatedPlaylist });
}
