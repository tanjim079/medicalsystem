/**
 * Helpers for HTTP 429 (Too Many Requests) responses from the API.
 * The backend sends both a `Retry-After` header (exposed via CORS) and a `retryAfter`
 * field (seconds) in the JSON body; either may be missing, so both are checked.
 */
export function getRetryAfterSeconds(res: Response, body?: unknown): number | null {
  const fromBody = (body as { retryAfter?: unknown } | null | undefined)?.retryAfter;
  if (typeof fromBody === 'number' && Number.isFinite(fromBody) && fromBody > 0) {
    return Math.ceil(fromBody);
  }
  const header = res.headers.get('Retry-After');
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  // Retry-After may also be an HTTP date.
  const date = Date.parse(header);
  if (!Number.isNaN(date)) {
    const diff = Math.ceil((date - Date.now()) / 1000);
    return diff > 0 ? diff : null;
  }
  return null;
}

/** "45 seconds", "1:30", "14:05" — a compact countdown label. */
export function formatRetryTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`;
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')} minutes`;
}
