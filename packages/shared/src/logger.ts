export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogContext = Record<string, unknown>;

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERN =
  /pass(word|wd)?|secret|token|authorization|cookie|api[-_]?key|postgres_url|database_url|connectionstring/i;

const CONNECTION_STRING_PATTERN = /(postgres(?:ql)?:\/\/[^:\s]+:)([^@\s]+)(@)/gi;

function getMinLevel(): LogLevel {
  const envLevel =
    typeof process !== "undefined"
      ? (process.env.LOG_LEVEL?.toLowerCase() as LogLevel | undefined)
      : undefined;
  if (envLevel && envLevel in LEVEL_PRIORITY) {
    return envLevel;
  }
  const isProd =
    typeof process !== "undefined" && process.env.NODE_ENV === "production";
  return isProd ? "info" : "debug";
}

function isProduction(): boolean {
  return (
    typeof process !== "undefined" && process.env.NODE_ENV === "production"
  );
}

function sanitizeString(value: string): string {
  return value.replace(CONNECTION_STRING_PATTERN, "$1[REDACTED]$3");
}

function serializeError(err: Error, depth = 0): Record<string, unknown> {
  if (depth > 3) {
    return { name: err.name, message: sanitizeString(err.message) };
  }

  const serialized: Record<string, unknown> = {
    name: err.name,
    message: sanitizeString(err.message),
  };

  const errWithExtras = err as Error & {
    code?: unknown;
    statusCode?: unknown;
    cause?: unknown;
  };

  if (errWithExtras.code !== undefined) {
    serialized.code = errWithExtras.code;
  }
  if (errWithExtras.statusCode !== undefined) {
    serialized.statusCode = errWithExtras.statusCode;
  }
  if (err.stack) {
    serialized.stack = sanitizeString(err.stack);
  }
  if (errWithExtras.cause instanceof Error) {
    serialized.cause = serializeError(errWithExtras.cause, depth + 1);
  } else if (errWithExtras.cause !== undefined) {
    serialized.cause = sanitizeValue(errWithExtras.cause, depth + 1);
  }

  return serialized;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[MaxDepth]";
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    return sanitizeString(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Error) {
    return serializeError(value, depth);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }

  return String(value);
}

export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  child(bindings: LogContext): Logger;
}

function createLogger(bindings: LogContext = {}): Logger {
  const emit = (level: LogLevel, message: string, context?: LogContext) => {
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[getMinLevel()]) {
      return;
    }

    const timestamp = new Date().toISOString();
    const mergedContext = sanitizeValue({
      ...bindings,
      ...(context ?? {}),
    }) as Record<string, unknown>;

    const safeMessage = sanitizeString(message);
    const hasContext = Object.keys(mergedContext).length > 0;

    const payload = {
      timestamp,
      level,
      message: safeMessage,
      ...(hasContext ? mergedContext : {}),
    };

    const sink =
      level === "error"
        ? console.error
        : level === "warn"
          ? console.warn
          : level === "debug"
            ? console.debug
            : console.info;

    if (isProduction()) {
      sink(JSON.stringify(payload));
    } else {
      const prefix = `[${timestamp}] ${level.toUpperCase().padEnd(5)} ${safeMessage}`;
      if (hasContext) {
        sink(prefix, mergedContext);
      } else {
        sink(prefix);
      }
    }
  };

  return {
    debug: (message, context) => emit("debug", message, context),
    info: (message, context) => emit("info", message, context),
    warn: (message, context) => emit("warn", message, context),
    error: (message, context) => emit("error", message, context),
    child: (childBindings) =>
      createLogger({ ...bindings, ...childBindings }),
  };
}

export const logger = createLogger();
export { createLogger };
