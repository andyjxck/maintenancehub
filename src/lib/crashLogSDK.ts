/**
 * Maintenance Hub — Crash Log SDK
 *
 * Drop this into any client website to send automated crash reports
 * to your Maintenance Hub. Call initCrashLogger() once on page load.
 *
 * The endpoint is a Firebase Cloud Function (see SETUP.md for deployment).
 * Client sites NEVER write directly to Firestore — all crash logs go via
 * the Cloud Function which validates the API key and writes server-side.
 */

interface CrashLoggerConfig {
  clientId: string;
  endpoint: string;
  apiKey: string;
}

interface CrashPayload {
  clientId: string;
  errorMessage: string;
  stackTrace: string;
  url: string;
  userAction: string;
  severity: 'fatal' | 'error' | 'warning' | 'info';
  metadata?: Record<string, unknown>;
}

async function sendCrashLog(config: CrashLoggerConfig, payload: CrashPayload): Promise<void> {
  try {
    await fetch(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Silent fail — never let crash reporting break the site
  }
}

export function initCrashLogger(config: CrashLoggerConfig): void {
  // Unhandled JS errors
  window.addEventListener('error', (event) => {
    sendCrashLog(config, {
      clientId: config.clientId,
      errorMessage: event.message ?? 'Unknown error',
      stackTrace: event.error?.stack ?? '',
      url: window.location.href,
      userAction: document.title,
      severity: 'error',
      metadata: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  // Unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    sendCrashLog(config, {
      clientId: config.clientId,
      errorMessage: reason?.message ?? String(reason) ?? 'Unhandled promise rejection',
      stackTrace: reason?.stack ?? '',
      url: window.location.href,
      userAction: document.title,
      severity: 'error',
    });
  });
}

/**
 * Manually report a known error with full context.
 * Use this in try/catch blocks for critical operations.
 */
export function reportError(
  config: CrashLoggerConfig,
  error: Error,
  userAction: string,
  severity: CrashPayload['severity'] = 'error',
  metadata?: Record<string, unknown>
): void {
  sendCrashLog(config, {
    clientId: config.clientId,
    errorMessage: error.message,
    stackTrace: error.stack ?? '',
    url: window.location.href,
    userAction,
    severity,
    metadata,
  });
}
