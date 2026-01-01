import type { Route } from "./+types/ws";

export async function loader({ request, context }: Route.LoaderArgs) {
  const upgradeHeader = request.headers.get("Upgrade");

  if (upgradeHeader !== "websocket") {
    return new Response("Expected WebSocket", { status: 426 });
  }

  const url = new URL(request.url);
  const screenId = url.searchParams.get("screenId");

  if (!screenId) {
    return new Response("Screen ID required", { status: 400 });
  }

  // Forward WebSocket connection to the screen's Durable Object
  const doId = context.cloudflare.env.SCREEN_CONNECTION.idFromName(screenId);
  const stub = context.cloudflare.env.SCREEN_CONNECTION.get(doId);

  return stub.fetch(request);
}
