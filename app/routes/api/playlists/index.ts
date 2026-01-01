import type { Route } from "./+types/index";
import { listPlaylists, createPlaylist } from "~/lib/db";

export async function loader({ context }: Route.LoaderArgs) {
  const db = context.cloudflare.env.DB;
  const playlists = await listPlaylists(db);

  return Response.json({ playlists });
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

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

  const db = context.cloudflare.env.DB;
  const playlistId = crypto.randomUUID();

  try {
    const playlist = await createPlaylist(db, {
      id: playlistId,
      name: body.name.trim(),
    });

    return Response.json({ playlist }, { status: 201 });
  } catch (error) {
    console.error("Database error:", error);
    return Response.json(
      { error: "Failed to create playlist" },
      { status: 500 }
    );
  }
}
