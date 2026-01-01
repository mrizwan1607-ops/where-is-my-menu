import type { Route } from "./+types/index";
import { listScreens } from "~/lib/db";

export async function loader({ context }: Route.LoaderArgs) {
  const db = context.cloudflare.env.DB;
  const screens = await listScreens(db);

  return Response.json({ screens });
}
