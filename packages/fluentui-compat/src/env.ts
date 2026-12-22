/**
 * Environment detection helpers that are safe in pure ESM / browser environments
 * (such as Vite or native browser ESM) where `process` may be undefined.
 *
 * @internal
 */

/**
 * Returns `true` when `process.env.NODE_ENV === 'development'`.
 * Evaluates safely to `false` when `process` is unavailable.
 *
 * @internal
 */
export function isDev(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.env != null &&
    process.env.NODE_ENV === 'development'
  );
}

/**
 * Returns `true` when `process.env.NODE_ENV` is defined and not `'production'`.
 * Evaluates safely to `false` when `process` is unavailable (e.g. pure browser ESM).
 *
 * @internal
 */
export function isNotProd(): boolean {
  return (
    typeof process !== 'undefined' &&
    process.env != null &&
    process.env.NODE_ENV !== 'production'
  );
}
