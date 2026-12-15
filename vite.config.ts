import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { invalidUrlEnv, missingEnv } from './src/lib/config-check.ts';

/** Fails a real build with a clear message instead of shipping a site that cannot reach the API. */
function requireEnv(): Plugin {
  return {
    name: 'qrew-require-env',
    configResolved(config) {
      if (config.command !== 'build') return;
      const env = loadEnv(config.mode, config.envDir, 'VITE_');
      const invalid = invalidUrlEnv(env);
      if (invalid.length > 0) {
        throw new Error(`Not an http(s) URL: ${invalid.join(', ')}.`);
      }
      const missing = missingEnv(env);
      if (missing.length > 0) {
        throw new Error(
          `Missing environment variables: ${missing.join(', ')}. Copy .env.example to .env.local, or set them in Cloudflare Pages.`,
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), requireEnv()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
