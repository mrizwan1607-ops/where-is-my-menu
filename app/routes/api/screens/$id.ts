import type { Route } from "./+types/$id";
import { requireAuth, requireRole } from "~/lib/auth";
import {
  getScreen,
  updateScreen,
  deleteScreen,
  getPlaylistWithItems,
} from "~/lib/db";

export async function loader({ params, request, context }: Route.LoaderArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    const { user } = await requireAuth(request, jwtSecret);
    const db = context.cloudflare.env.DB;
    const screen = await getScreen(db, params.id, user.tenantId);

    if (!screen) {
      return Response.json({ error: "Screen not found" }, { status: 404 });
    }

    return Response.json({ screen });
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Failed to fetch screen" }, { status: 500 });
  }
}

export async function action({ params, request, context }: Route.ActionArgs) {
  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  let tenantId: string;
  try {
    const { user } = await requireRole(request, jwtSecret, "admin");
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = context.cloudflare.env.DB;

  if (request.method === "PUT") {
    const body = (await request.json()) as {
      name?: string;
      assigned_playlist_id?: string | null;
    };

    const screen = await updateScreen(db, params.id, tenantId, {
      name: body.name,
      assigned_playlist_id: body.assigned_playlist_id,
    });

    if (!screen) {
      return Response.json({ error: "Screen not found" }, { status: 404 });
    }

    // Notify screen about update
    if (body.assigned_playlist_id !== undefined) {
      try {
        const screenDoId = context.cloudflare.env.SCREEN_CONNECTION.idFromName(
          params.id
        );
        const screenDo =
          context.cloudflare.env.SCREEN_CONNECTION.get(screenDoId);

        if (body.assigned_playlist_id) {
          const playlist = await getPlaylistWithItems(
            db,
            body.assigned_playlist_id,
            tenantId
          );
          await screenDo.fetch(
            new Request("http://internal/notify", {
              method: "POST",
              body: JSON.stringify({
                type: "playlist_updated",
                playlist: playlist
                  ? {
                      playlistId: playlist.id,
                      playlistName: playlist.name,
                      items: playlist.items.map((item) => ({
                        id: item.id,
                        mediaId: item.media_id,
                        type: item.media.type,
                        url: `/api/media/file/${item.media.r2_object_key}`,
                        duration_seconds: item.duration_seconds,
                        position: item.position,
                      })),
                      updatedAt: playlist.updated_at,
                    }
                  : null,
              }),
            })
          );
        } else {
          await screenDo.fetch(
            new Request("http://internal/notify", {
              method: "POST",
              body: JSON.stringify({ type: "screen_unassigned" }),
            })
          );
        }
      } catch (error) {
        console.error(`Failed to notify screen ${params.id}:`, error);
      }
    }

    return Response.json({ screen });
  }

  if (request.method === "DELETE") {
    const deleted = await deleteScreen(db, params.id, tenantId);
    if (!deleted) {
      return Response.json({ error: "Screen not found" }, { status: 404 });
    }
    return Response.json({ success: true });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
