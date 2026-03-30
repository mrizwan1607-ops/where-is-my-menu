import { createRequestHandler } from "react-router";
import { validateCsrf, setCsrfCookie } from "../app/lib/csrf";
import { markStaleScreensOffline } from "../app/lib/db";

// Export Durable Objects
export { PairingDO } from "./durable-objects/pairing";
export { ScreenConnectionDO } from "./durable-objects/screen-connection";

declare module "react-router" {
  export interface AppLoadContext {
    cloudflare: {
      env: Env;
      ctx: ExecutionContext;
    };
  }
}

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE
);

export default {
  async fetch(request, env, ctx) {
    // CSRF validation on API mutation requests
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const csrfError = validateCsrf(request);
      if (csrfError) return csrfError;
    }

    const response = await requestHandler(request, {
      cloudflare: { env, ctx },
    });

    // Ensure CSRF cookie is set on every response (for the frontend to read)
    const cookies = request.headers.get("Cookie") || "";
    if (!cookies.includes("csrf_token=")) {
      response.headers.append("Set-Cookie", setCsrfCookie());
    }

    return response;
  },

  async scheduled(event, env, ctx) {
    // Mark screens as offline if they haven't sent a heartbeat in 5 minutes
    const count = await markStaleScreensOffline(env.DB, 5);
    console.log(`[Cron] Marked ${count} screen(s) as offline`);
  },
} satisfies ExportedHandler<Env>;
