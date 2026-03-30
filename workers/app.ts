import { createRequestHandler } from "react-router";
import { validateCsrf, setCsrfCookie } from "../app/lib/csrf";
import { markStaleScreensOffline } from "../app/lib/db";
import { initSentry, captureException } from "../app/lib/sentry";
import { logger } from "../app/lib/logger";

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
    const startTime = Date.now();
    const url = new URL(request.url);
    const method = request.method;

    // Initialize Sentry for error tracking
    const sentry = initSentry(request, env, ctx);

    try {
      // CSRF validation on API mutation requests
      if (url.pathname.startsWith("/api/")) {
        const csrfError = validateCsrf(request);
        if (csrfError) {
          const duration_ms = Date.now() - startTime;
          logger.apiRequest({
            route: url.pathname,
            method,
            statusCode: csrfError.status,
            duration_ms,
          });
          return csrfError;
        }
      }

      const response = await requestHandler(request, {
        cloudflare: { env, ctx },
      });

      // Ensure CSRF cookie is set on every response (for the frontend to read)
      const cookies = request.headers.get("Cookie") || "";
      if (!cookies.includes("csrf_token=")) {
        response.headers.append("Set-Cookie", setCsrfCookie());
      }

      // Log request timing for API routes
      if (url.pathname.startsWith("/api/")) {
        const duration_ms = Date.now() - startTime;
        logger.apiRequest({
          route: url.pathname,
          method,
          statusCode: response.status,
          duration_ms,
        });
      }

      return response;
    } catch (error) {
      // Capture unhandled exceptions in Sentry
      if (error instanceof Error) {
        captureException(sentry, error, {
          route: url.pathname,
          method,
        });
      }

      const duration_ms = Date.now() - startTime;
      logger.error("Unhandled exception in worker fetch", {
        route: url.pathname,
        method,
        duration_ms,
        error: error instanceof Error ? error.message : String(error),
      });

      // Return generic error response
      return new Response(
        JSON.stringify({ error: "Internal server error" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
  },

  async scheduled(event, env, ctx) {
    try {
      // Mark screens as offline if they haven't sent a heartbeat in 5 minutes
      const count = await markStaleScreensOffline(env.DB, 5);
      logger.info(`Cron job completed: marked screens offline`, {
        route: "cron:mark-stale-screens",
        screensMarked: count,
      });
    } catch (error) {
      logger.error("Cron job failed", {
        route: "cron:mark-stale-screens",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
} satisfies ExportedHandler<Env>;
