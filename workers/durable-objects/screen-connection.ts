import { DurableObject } from "cloudflare:workers";
import type { WSMessageToPlayer, WSMessageFromPlayer } from "../../app/types";

/**
 * ScreenConnectionDO manages WebSocket connections for a single screen.
 * Each screen has its own DO instance, keyed by screenId.
 * Handles real-time playlist updates and heartbeat monitoring.
 */
export class ScreenConnectionDO extends DurableObject<Env> {
  private connections: Set<WebSocket> = new Set();
  private screenId: string | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // WebSocket upgrade request
    if (request.headers.get("Upgrade") === "websocket") {
      return this.handleWebSocket(request);
    }

    // HTTP API for sending updates to connected clients
    if (request.method === "POST" && path === "/broadcast") {
      const message = (await request.json()) as WSMessageToPlayer;
      return this.handleBroadcast(message);
    }

    if (request.method === "GET" && path === "/status") {
      return Response.json({
        connections: this.connections.size,
        screenId: this.screenId,
      });
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  }

  private handleWebSocket(request: Request): Response {
    const url = new URL(request.url);
    this.screenId = url.searchParams.get("screenId");

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    this.connections.add(server);

    // Send initial ping to confirm connection
    server.send(JSON.stringify({ type: "ping" }));

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    try {
      const data = JSON.parse(message as string) as WSMessageFromPlayer;

      if (data.type === "pong") {
        // Connection is alive
        return;
      }

      if (data.type === "heartbeat") {
        // Update screen status in D1 if needed
        // For now, just acknowledge
        ws.send(JSON.stringify({ type: "ping" }));
      }
    } catch (error) {
      console.error("Error processing WebSocket message:", error);
    }
  }

  webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    wasClean: boolean
  ): void {
    this.connections.delete(ws);
  }

  webSocketError(ws: WebSocket, error: unknown): void {
    console.error("WebSocket error:", error);
    this.connections.delete(ws);
  }

  private handleBroadcast(message: WSMessageToPlayer): Response {
    const messageStr = JSON.stringify(message);
    let sent = 0;

    for (const ws of this.connections) {
      try {
        ws.send(messageStr);
        sent++;
      } catch (error) {
        console.error("Error sending to WebSocket:", error);
        this.connections.delete(ws);
      }
    }

    return Response.json({ sent, total: this.connections.size });
  }

  /**
   * Broadcast playlist update to all connected clients for this screen
   */
  async broadcastPlaylistUpdate(
    playlist: WSMessageToPlayer & { type: "playlist_updated" }
  ): Promise<void> {
    const messageStr = JSON.stringify(playlist);
    for (const ws of this.connections) {
      try {
        ws.send(messageStr);
      } catch (error) {
        this.connections.delete(ws);
      }
    }
  }

  /**
   * Notify screen that it has been unassigned from its playlist
   */
  async broadcastUnassigned(): Promise<void> {
    const message: WSMessageToPlayer = { type: "screen_unassigned" };
    const messageStr = JSON.stringify(message);
    for (const ws of this.connections) {
      try {
        ws.send(messageStr);
      } catch (error) {
        this.connections.delete(ws);
      }
    }
  }
}
