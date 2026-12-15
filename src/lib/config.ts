import { invalidUrlEnv, missingEnv } from './config-check';

export interface Config {
  /** Storefront API base URL without a trailing slash. */
  apiUrl: string;
  storefrontKey: string;
  turnstileSiteKey: string;
  staffLoginUrl: string;
}

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid site configuration: ${problems.join('; ')}`);
  }
}

/** Reads and validates the `VITE_*` values. Throws a `ConfigError` naming every problem. */
export function readConfig(env: Record<string, unknown> = import.meta.env): Config {
  const problems = missingEnv(env).map((name) => `${name} is not set`);
  const text = (name: string) =>
    typeof env[name] === 'string' ? (env[name] as string).trim() : '';

  const apiUrl = text('VITE_QREW_API_URL').replace(/\/+$/, '');
  const staffLoginUrl = text('VITE_STAFF_LOGIN_URL');
  for (const name of invalidUrlEnv(env)) problems.push(`${name} is not an http(s) URL`);
  if (problems.length > 0) throw new ConfigError(problems);

  return {
    apiUrl,
    storefrontKey: text('VITE_QREW_STOREFRONT_KEY'),
    turnstileSiteKey: text('VITE_TURNSTILE_SITE_KEY'),
    staffLoginUrl,
  };
}
