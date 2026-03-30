import type { Route } from "./+types/index";
import { requireAuth } from "~/lib/auth";
import { listPlaylists, createPlaylist, parsePagination } from "~/lib/db";

export async function loader({ request, context }: Route.LoaderArgs) {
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
    const url = new URL(request.url);
    const pagination = parsePagination(url);
    const result = await listPlaylists(db, user.tenantId, pagination);
    return Response.json(result);
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json(
      { error: "Failed to fetch playlists" },
      { status: 500 }
    );
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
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

  const body = (await request.json()) as { name: string };
  if (!body.name?.trim()) {
    return Response.json({ error: "Name is required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;
  const playlist = await createPlaylist(db, {
    id: crypto.randomUUID(),
    tenant_id: tenantId,
    name: body.name.trim(),
  });

  return Response.json({ playlist }, { status: 201 });
}
