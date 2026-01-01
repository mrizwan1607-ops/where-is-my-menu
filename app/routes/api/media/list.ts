import type { Route } from "./+types/list";
import { listMedia } from "~/lib/db";

export async function loader({ context }: Route.LoaderArgs) {
  const db = context.cloudflare.env.DB;
  const media = await listMedia(db);

  return Response.json({ media });
}
