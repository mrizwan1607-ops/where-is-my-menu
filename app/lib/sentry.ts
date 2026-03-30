/**
 * Sentry integration for Cloudflare Workers
 * Captures unhandled exceptions and API errors with context
 */

import { Toucan } from "toucan-js";
import type { ExecutionContext } from "@cloudflare/workers-types";

export interface SentryContext {
  route?: string;
  tenantId?: string;
  userId?: string;
  method?: string;
  statusCode?: number;
}

/**
 * Initialize Sentry client for error tracking
 */
export function initSentry(
  request: Request,
  env: { SENTRY_DSN?: string; ENVIRONMENT?: string },
  ctx: ExecutionContext
): Toucan | null {
  // Only initialize if DSN is configured
  if (!env.SENTRY_DSN) {
    return null;
  }

  const sentry = new Toucan({
    dsn: env.SENTRY_DSN,
    environment: env.ENVIRONMENT || "production",
    context: ctx,
    request,
    // Track request details
    requestDataOptions: {
      allowedHeaders: ["user-agent", "content-type", "accept"],
      allowedSearchParams: /(.*)/,
    },
  });

  return sentry;
}

/**
 * Capture an exception with additional context
 */
export function captureException(
  sentry: Toucan | null,
  error: Error,
  context?: SentryContext
) {
  if (!sentry) return;

  if (context) {
    sentry.setTags({
      route: context.route || "unknown",
      method: context.method || "unknown",
    });

    if (context.tenantId) {
      sentry.setTag("tenantId", context.tenantId);
    }
    if (context.userId) {
      sentry.setUser({ id: context.userId });
    }
    if (context.statusCode) {
      sentry.setTag("statusCode", String(context.statusCode));
    }
  }

  sentry.captureException(error);
}

/**
 * Capture API errors (4xx/5xx) with context
 */
export function captureApiError(
  sentry: Toucan | null,
  statusCode: number,
  message: string,
  context?: SentryContext
) {
  if (!sentry) return;

  // Only capture server errors (5xx) and important client errors
  if (statusCode < 400) return;

  // Skip common client errors that aren't bugs
  if (statusCode === 401 || statusCode === 403 || statusCode === 404) {
    return;
  }

  const error = new Error(message);
  error.name = `ApiError${statusCode}`;

  captureException(sentry, error, { ...context, statusCode });
}
