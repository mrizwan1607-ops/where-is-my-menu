import type { Route } from "./+types/file.$key";
import { getR2Object } from "~/lib/r2";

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
