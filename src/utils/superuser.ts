/**
 * Whether a stored `_users.is_superuser` value means "superuser".
 *
 * The column holds 1/0 (written by the app) or 'true'/'false' (written by
 * soul: its CLI, and on user creation since soul-cli 0.12.2). The string
 * 'false' is truthy in JavaScript, so never test the raw value. Matches
 * soul's own `toBoolean`.
 */
export const isSuperuser = (value: unknown): boolean =>
  value === true ||
  value === 1 ||
  (typeof value === 'string' && ['1', 'true'].includes(value.toLowerCase()))
