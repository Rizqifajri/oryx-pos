/** Waits before each retry; the next attempt opens a fresh connection (Neon may be waking up). */
export const RETRY_DELAYS_MS = [200, 1000];

/**
 * A failure of the socket rather than of the SQL: the websocket's ErrorEvent
 * (not an Error at all) or a node network error. Postgres errors carry a
 * 5-character SQLSTATE code and are never retried.
 */
export function isConnectionError(error: unknown) {
  if (!(error instanceof Error)) return true;
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return false;
  return /Connection terminated|ECONNRESET|ETIMEDOUT|EPIPE|socket|WebSocket/i.test(`${code ?? ""} ${error.message}`);
}

const queryText = (args: unknown[]) =>
  typeof args[0] === "string" ? args[0] : (args[0] as { text?: unknown } | undefined)?.text;

/**
 * Wraps a pg `query` so a read that failed on a dropped or failed connection is
 * retried. Writes are never retried: they may have run before the socket died.
 */
export function retryReads<Q extends (...args: never[]) => Promise<unknown>>(
  query: Q,
  onRetry: (error: unknown, attempt: number) => void = () => {},
  delays = RETRY_DELAYS_MS,
): Q {
  return (async (...args: Parameters<Q>) => {
    const text = queryText(args);
    const isRead = typeof text === "string" && /^\s*select\b/i.test(text);
    for (let attempt = 0; ; attempt++) {
      try {
        return await query(...args);
      } catch (error) {
        if (!isRead || attempt >= delays.length || !isConnectionError(error)) throw error;
        onRetry(error, attempt + 1);
        await new Promise((r) => setTimeout(r, delays[attempt]));
      }
    }
  }) as Q;
}
