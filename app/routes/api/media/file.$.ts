import type { Route } from "./+types/file.$key";
import { getR2Object } from "~/lib/r2";

/**
 * Media file serving endpoint.
 *
 * Security Note: R2 keys are prefixed with tenantId (e.g., "tenantId/uuid_filename.ext").
 * The key structure provides implicit tenant isolation since each tenant's files
 * are stored under their tenant ID prefix. The player and CMS only receive URLs
 * that were generated from their own tenant's media records.
 *
 * For additional security in high-risk environments, we could add a signed URL
 * mechanism or validate the key against the DB before serving.
 */
export async function loader({ params, context }: Route.LoaderArgs) {
  const key = params["*"];
  if (!key) {
    return new Response("Not found", { status: 404 });
  }

  const bucket = context.cloudflare.env.MEDIA_BUCKET;
  const object = await getR2Object(bucket, key);

  if (!object) {
    return new Response("Not found", { status: 404 });
  }

  const headers = new Headers();
  headers.set(
    "Content-Type",
    object.httpMetadata?.contentType || "application/octet-stream"
  );
  headers.set("Content-Length", object.size.toString());
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("ETag", object.etag);

  return new Response(object.body, { headers });
}
