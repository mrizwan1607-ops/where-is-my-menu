import type { Route } from "./+types/$id";
import { requireAuth } from "~/lib/auth";
import { getPlaylistWithItems, updatePlaylist, deletePlaylist } from "~/lib/db";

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
    const playlist = await getPlaylistWithItems(db, params.id, user.tenantId);

    if (!playlist) {
      return Response.json({ error: "Playlist not found" }, { status: 404 });
    }

    return Response.json({ playlist });
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json(
      { error: "Failed to fetch playlist" },
      { status: 500 }
    );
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
    const { user } = await requireAuth(request, jwtSecret);
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = context.cloudflare.env.DB;

  if (request.method === "PUT") {
    const body = (await request.json()) as { name: string };
    if (!body.name?.trim()) {
      return Response.json({ error: "Name is required" }, { status: 400 });
    }

    const playlist = await updatePlaylist(
      db,
      params.id,
      tenantId,
      body.name.trim()
    );
    if (!playlist) {
      return Response.json({ error: "Playlist not found" }, { status: 404 });
    }
    return Response.json({ playlist });
  }

  if (request.method === "DELETE") {
    const deleted = await deletePlaylist(db, params.id, tenantId);
    if (!deleted) {
      return Response.json({ error: "Playlist not found" }, { status: 404 });
    }
    return Response.json({ success: true });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
