/** The four public `VITE_*` values the site needs. Pure, so `vite.config.ts` can use it too. */
export const REQUIRED_ENV = [
  'VITE_QREW_API_URL',
  'VITE_QREW_STOREFRONT_KEY',
  'VITE_TURNSTILE_SITE_KEY',
  'VITE_STAFF_LOGIN_URL',
] as const;

/** Names of required variables that are missing, not a string, or empty after trimming. */
export function missingEnv(env: Record<string, unknown>): string[] {
  return REQUIRED_ENV.filter((name) => {
    const value = env[name];
    return typeof value !== 'string' || value.trim() === '';
  });
}
