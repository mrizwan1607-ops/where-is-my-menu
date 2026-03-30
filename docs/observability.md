# Observability Setup

This document describes the observability infrastructure implemented for Fresh Wall.

## Overview

Fresh Wall uses a comprehensive observability stack including:
- **Structured Logging**: JSON-formatted logs with contextual information
- **Error Monitoring**: Sentry integration for exception tracking
- **Performance Tracking**: Request timing and duration metrics

## Structured Logging

### Logger Utility (`app/lib/logger.ts`)

All logs are output in JSON format with the following fields:
- `timestamp`: ISO 8601 timestamp
- `level`: debug, info, warn, or error
- `message`: Human-readable message
- `route`: API route path (e.g., `/api/auth/login`)
- `tenantId`: Tenant identifier (when available)
- `userId`: User identifier (when available)
- `duration_ms`: Request duration in milliseconds
- `statusCode`: HTTP status code
- Additional context fields as needed

### Usage

```typescript
import { logger } from "~/lib/logger";

// Basic logging
logger.info("User logged in", { userId: "123", tenantId: "abc" });
logger.error("Database error", { error: error.message });

// API request logging (with timing)
logger.apiRequest({
  route: "/api/screens",
  method: "GET",
  statusCode: 200,
  duration_ms: 45,
  tenantId: "abc",
  userId: "123",
});
```

### Viewing Logs

**Local Development:**
```bash
npm run dev
# Logs appear in terminal as JSON
```

**Production (Cloudflare Workers):**
```bash
# Real-time log tailing
wrangler tail

# Or view in Cloudflare Dashboard
# Workers & Pages → Your Worker → Logs
```

## Error Monitoring

### Sentry Integration (`app/lib/sentry.ts`)

Sentry captures:
- Unhandled exceptions in the worker fetch handler
- API errors (4xx/5xx) with context
- Custom error events

### Configuration

Add to your `.dev.vars` or Cloudflare Worker environment variables:

```env
SENTRY_DSN=https://your-project-id@sentry.io/your-project
ENVIRONMENT=production
```

### Error Capturing

Errors are automatically captured by the worker middleware. Manual capture:

```typescript
import { initSentry, captureException } from "~/lib/sentry";

// In a handler
const sentry = initSentry(request, env, ctx);

try {
  // Your code
} catch (error) {
  captureException(sentry, error, {
    route: "/api/some-route",
    tenantId: user.tenantId,
    userId: user.userId,
  });
}
```

## Request Timing

### Middleware (`app/lib/timing-middleware.ts`)

Request timing is automatically tracked in `workers/app.ts` for all API routes.

The middleware:
1. Records request start time
2. Executes the request handler
3. Calculates duration
4. Logs the request with timing info
5. Captures API errors in Sentry (5xx errors only)

### Timing Metrics

Every API request logs:
- Route path
- HTTP method
- Status code
- Duration in milliseconds
- User and tenant context (when authenticated)

Example log output:
```json
{
  "timestamp": "2024-01-15T10:30:45.123Z",
  "level": "info",
  "message": "GET /api/screens - 200",
  "route": "/api/screens",
  "method": "GET",
  "statusCode": 200,
  "duration_ms": 45,
  "tenantId": "abc123",
  "userId": "user456"
}
```

## Implementation Status

### ✅ Completed
- Structured logger utility
- Sentry integration
- Request timing middleware
- Worker-level error handling
- Updated routes:
  - `/api/auth/login`
  - `/api/screens`
  - `/api/media/upload`

### 🔄 In Progress
Gradually migrating all API routes to use the new logger. Routes still using `console.log`:
- `/api/playlists/*`
- `/api/player/*`
- Other API endpoints

### Migration Guide

To migrate a route to structured logging:

1. Import the logger:
   ```typescript
   import { logger } from "~/lib/logger";
   ```

2. Add timing tracking:
   ```typescript
   export async function action({ request, context }) {
     const startTime = Date.now();
     
     try {
       // Your handler logic
       
       logger.info("Operation completed", {
         route: "/api/your-route",
         duration_ms: Date.now() - startTime,
         tenantId: user.tenantId,
       });
       
       return response;
     } catch (error) {
       logger.error("Operation failed", {
         route: "/api/your-route",
         duration_ms: Date.now() - startTime,
         error: error.message,
       });
       throw error;
     }
   }
   ```

3. Replace `console.log` / `console.error` with `logger.*` calls

## Future Enhancements

- **Super Admin Dashboard**: Display aggregated timing metrics
- **Alerting**: Configure Sentry alerts for high error rates
- **Metrics Export**: Export metrics to Cloudflare Analytics Engine
- **Performance Budgets**: Alert on slow API endpoints (>500ms)
