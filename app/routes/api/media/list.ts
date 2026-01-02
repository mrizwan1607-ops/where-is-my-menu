import type { Route } from "./+types/list";
import { requireAuth } from "~/lib/auth";
import { listMedia } from "~/lib/db";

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
    const media = await listMedia(db, user.tenantId);

    return Response.json({ media });
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Failed to fetch media" }, { status: 500 });
  }
}
