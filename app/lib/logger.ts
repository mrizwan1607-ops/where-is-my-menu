/**
 * Structured logging utility for Cloudflare Workers
 * Outputs JSON-formatted logs for better observability
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogContext {
  route?: string;
  tenantId?: string;
  userId?: string;
  duration_ms?: number;
  statusCode?: number;
  method?: string;
  [key: string]: unknown;
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  route?: string;
  tenantId?: string;
  userId?: string;
  duration_ms?: number;
  statusCode?: number;
  method?: string;
  [key: string]: unknown;
}

class Logger {
  private formatLog(level: LogLevel, message: string, context?: LogContext): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...context,
    };
    return entry;
  }

  private output(entry: LogEntry) {
    console.log(JSON.stringify(entry));
  }

  debug(message: string, context?: LogContext) {
    this.output(this.formatLog("debug", message, context));
  }

  info(message: string, context?: LogContext) {
    this.output(this.formatLog("info", message, context));
  }

  warn(message: string, context?: LogContext) {
    this.output(this.formatLog("warn", message, context));
  }

  error(message: string, context?: LogContext) {
    this.output(this.formatLog("error", message, context));
  }

  /**
   * Log an API request with timing information
   */
  apiRequest(context: Required<Pick<LogContext, "route" | "method" | "statusCode" | "duration_ms">> & LogContext) {
    const level: LogLevel = context.statusCode >= 500 ? "error" : context.statusCode >= 400 ? "warn" : "info";
    this.output(
      this.formatLog(
        level,
        `${context.method} ${context.route} - ${context.statusCode}`,
        context
      )
    );
  }
}

// Export singleton instance
export const logger = new Logger();
