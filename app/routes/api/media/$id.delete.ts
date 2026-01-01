import type { Route } from "./+types/$id.delete";
import { getMedia, deleteMedia } from "~/lib/db";
import { deleteFromR2 } from "~/lib/r2";

export async function action({ request, params, context }: Route.ActionArgs) {
  if (request.method !== "DELETE") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const { id } = params;
  if (!id) {
    return Response.json({ error: "Media ID required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;
  const bucket = context.cloudflare.env.MEDIA_BUCKET;

  // Get media record
  const media = await getMedia(db, id);
  if (!media) {
    return Response.json({ error: "Media not found" }, { status: 404 });
  }

  try {
    // Delete from R2
    await deleteFromR2(bucket, media.r2_object_key);
  } catch (error) {
    console.error("R2 delete error:", error);
    // Continue with database deletion even if R2 fails
  }

  try {
    // Delete from database
    await deleteMedia(db, id);
    return Response.json({ success: true });
  } catch (error) {
    console.error("Database error:", error);
    return Response.json({ error: "Failed to delete media" }, { status: 500 });
  }
}
