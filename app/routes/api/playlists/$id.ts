import type { Route } from "./+types/$id";
import { getPlaylistWithItems, updatePlaylist, deletePlaylist } from "~/lib/db";

export async function loader({ params, context }: Route.LoaderArgs) {
  const { id } = params;
  if (!id) {
    return Response.json({ error: "Playlist ID required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;
  const playlist = await getPlaylistWithItems(db, id);

  if (!playlist) {
    return Response.json({ error: "Playlist not found" }, { status: 404 });
  }

  return Response.json({ playlist });
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const { id } = params;
  if (!id) {
    return Response.json({ error: "Playlist ID required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;

  if (request.method === "PUT") {
    const body = (await request.json()) as { name?: string };

    if (
      !body.name ||
      typeof body.name !== "string" ||
      body.name.trim().length === 0
    ) {
      return Response.json(
        { error: "Playlist name is required" },
        { status: 400 }
      );
    }

    try {
      const playlist = await updatePlaylist(db, id, body.name.trim());
      if (!playlist) {
        return Response.json({ error: "Playlist not found" }, { status: 404 });
      }
      return Response.json({ playlist });
    } catch (error) {
      console.error("Database error:", error);
      return Response.json(
        { error: "Failed to update playlist" },
        { status: 500 }
      );
    }
  }

  if (request.method === "DELETE") {
    try {
      await deletePlaylist(db, id);
      return Response.json({ success: true });
    } catch (error) {
      console.error("Database error:", error);
      return Response.json(
        { error: "Failed to delete playlist" },
        { status: 500 }
      );
    }
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
