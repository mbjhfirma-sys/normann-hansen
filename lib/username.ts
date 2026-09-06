const USERNAME_PATTERN = /^[a-z0-9_]+$/;

/** Trim + lowercase so "Martin", "martin", "MARTIN" all resolve to one identity. */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return username.length >= 3 && username.length <= 30 && USERNAME_PATTERN.test(username);
}
