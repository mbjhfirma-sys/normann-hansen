/**
 * Best-effort in-memory login throttle, keyed by normalized username.
 * Resets on cold start (serverless) - this is a courtesy brake against
 * casual brute-forcing, not a distributed rate limiter. bcrypt's own cost
 * factor is the real per-attempt cost floor.
 */
const MAX_FAILURES = 5;
const LOCKOUT_MS = 30_000;

const failures = new Map<string, { count: number; lockedUntil: number }>();

export function isLockedOut(username: string): boolean {
  const entry = failures.get(username);
  return entry != null && entry.lockedUntil > Date.now();
}

export function registerLoginFailure(username: string): void {
  const entry = failures.get(username) ?? { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILURES) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
    entry.count = 0;
  }
  failures.set(username, entry);
}
