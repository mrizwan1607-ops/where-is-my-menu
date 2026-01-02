import type { Route } from "./+types/$id.delete";
import { requireAuth } from "~/lib/auth";
import { getMedia, deleteMedia } from "~/lib/db";
import { deleteFromR2 } from "~/lib/r2";

export async function action({ params, request, context }: Route.ActionArgs) {
  if (request.method !== "DELETE") {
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
  const media = await getMedia(db, params.id, tenantId);

  if (!media) {
    return Response.json({ error: "Media not found" }, { status: 404 });
  }

  // Delete from R2
  const bucket = context.cloudflare.env.MEDIA_BUCKET;
  try {
    await deleteFromR2(bucket, media.r2_object_key);
  } catch (error) {
    console.error("R2 delete error:", error);
  }

  // Delete from database
  await deleteMedia(db, params.id, tenantId);

  return Response.json({ success: true });
}
