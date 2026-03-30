/**
 * Timing middleware for API request duration tracking
 * Records request start time and logs duration for every API request
 */

import { logger } from "./logger";
import type { Toucan } from "toucan-js";
import { captureApiError } from "./sentry";

export interface TimingContext {
  route: string;
  tenantId?: string;
  userId?: string;
}

/**
 * Wrap an API handler with timing and logging
 */
export async function withTiming<T>(
  handler: () => Promise<Response>,
  context: TimingContext,
  sentry?: Toucan | null
): Promise<Response> {
  const startTime = Date.now();
  const method = "API";

  try {
    const response = await handler();
    const duration_ms = Date.now() - startTime;

    // Log API request with timing
    logger.apiRequest({
      route: context.route,
      method,
      statusCode: response.status,
      duration_ms,
      tenantId: context.tenantId,
      userId: context.userId,
    });

    // Capture API errors in Sentry
    if (response.status >= 400) {
      captureApiError(
        sentry || null,
        response.status,
        `API error on ${context.route}`,
        {
          route: context.route,
          method,
          statusCode: response.status,
          tenantId: context.tenantId,
          userId: context.userId,
        }
      );
    }

    return response;
  } catch (error) {
    const duration_ms = Date.now() - startTime;

    // Log error
    logger.error(`Unhandled error in ${context.route}`, {
      route: context.route,
      duration_ms,
      tenantId: context.tenantId,
      userId: context.userId,
      error: error instanceof Error ? error.message : String(error),
    });

    // Capture in Sentry
    if (sentry && error instanceof Error) {
      captureApiError(sentry, 500, error.message, {
        route: context.route,
        method,
        statusCode: 500,
        tenantId: context.tenantId,
        userId: context.userId,
      });
    }

    // Re-throw to let the caller handle the response
    throw error;
  }
}

/**
 * Measure execution time of any async operation
 */
export async function measureTime<T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<T> {
  const startTime = Date.now();
  try {
    const result = await operation();
    const duration_ms = Date.now() - startTime;
    logger.debug(`Operation completed: ${operationName}`, { duration_ms });
    return result;
  } catch (error) {
    const duration_ms = Date.now() - startTime;
    logger.error(`Operation failed: ${operationName}`, {
      duration_ms,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
