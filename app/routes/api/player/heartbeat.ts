import type { Route } from "./+types/heartbeat";
import { updateScreenHeartbeat, getScreen } from "~/lib/db";

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const body = (await request.json()) as { screenId?: string };

  if (!body.screenId || typeof body.screenId !== "string") {
    return Response.json({ error: "Screen ID is required" }, { status: 400 });
  }

  const db = context.cloudflare.env.DB;

  // Verify screen exists
  const screen = await getScreen(db, body.screenId);
  if (!screen) {
    return Response.json({ error: "Screen not found" }, { status: 404 });
  }

  try {
    await updateScreenHeartbeat(db, body.screenId);
    return Response.json({ success: true });
  } catch (error) {
    console.error("Failed to update heartbeat:", error);
    return Response.json(
      { error: "Failed to update heartbeat" },
      { status: 500 }
    );
  }
}
