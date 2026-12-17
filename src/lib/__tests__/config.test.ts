import { describe, expect, it } from 'vitest';
import { readConfig } from '../config';
import { invalidUrlEnv, missingEnv, REQUIRED_ENV } from '../config-check';

const valid = {
  VITE_QREW_API_URL: 'https://api.example.test/api/storefront/v1',
  VITE_QREW_STOREFRONT_KEY: 'pk_live_demo',
  VITE_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
};

describe('missingEnv', () => {
  describe('happy paths', () => {
    it('reports nothing when all three are set', () => {
      expect(missingEnv(valid)).toEqual([]);
    });
  });

  describe('edge cases', () => {
    it.each(REQUIRED_ENV)('reports %s when only it is missing', (name) => {
      const { [name]: _removed, ...rest } = valid;
      expect(missingEnv(rest)).toEqual([name]);
    });

    it('treats an empty string as missing', () => {
      expect(missingEnv({ ...valid, VITE_QREW_STOREFRONT_KEY: '' })).toEqual([
        'VITE_QREW_STOREFRONT_KEY',
      ]);
    });

    it('treats whitespace only as missing', () => {
      expect(missingEnv({ ...valid, VITE_TURNSTILE_SITE_KEY: '   ' })).toEqual([
        'VITE_TURNSTILE_SITE_KEY',
      ]);
    });
  });

  describe('error cases', () => {
    it('reports every variable when none is set', () => {
      expect(missingEnv({})).toEqual([...REQUIRED_ENV]);
    });

    it('treats a non-string value as missing', () => {
      expect(missingEnv({ ...valid, VITE_QREW_API_URL: undefined })).toEqual(['VITE_QREW_API_URL']);
      expect(missingEnv({ ...valid, VITE_QREW_API_URL: true })).toEqual(['VITE_QREW_API_URL']);
    });
  });
});

describe('invalidUrlEnv', () => {
  it('accepts valid http(s) URLs', () => {
    expect(invalidUrlEnv(valid)).toEqual([]);
  });

  it('ignores unset values: missingEnv reports those', () => {
    expect(invalidUrlEnv({})).toEqual([]);
  });

  it('names an API URL that is not http(s)', () => {
    expect(invalidUrlEnv({ ...valid, VITE_QREW_API_URL: 'ftp://x' })).toEqual([
      'VITE_QREW_API_URL',
    ]);
  });
});

describe('readConfig', () => {
  describe('happy paths', () => {
    it('returns the validated values with demoPreview enabled by default', () => {
      expect(readConfig(valid)).toEqual({
        apiUrl: 'https://api.example.test/api/storefront/v1',
        storefrontKey: 'pk_live_demo',
        turnstileSiteKey: '1x00000000000000000000AA',
        demoPreview: true,
      });
    });
  });

  describe('edge cases', () => {
    it('removes trailing slashes from the API URL', () => {
      expect(readConfig({ ...valid, VITE_QREW_API_URL: 'http://localhost:8787/v1//' }).apiUrl).toBe(
        'http://localhost:8787/v1',
      );
    });

    it('trims surrounding spaces', () => {
      expect(
        readConfig({ ...valid, VITE_QREW_STOREFRONT_KEY: ' pk_live_demo ' }).storefrontKey,
      ).toBe('pk_live_demo');
    });

    it('turns demoPreview off when VITE_DEMO_PREVIEW is false', () => {
      expect(readConfig({ ...valid, VITE_DEMO_PREVIEW: 'false' }).demoPreview).toBe(false);
      expect(readConfig({ ...valid, VITE_DEMO_PREVIEW: ' FALSE ' }).demoPreview).toBe(false);
    });
  });

  describe('error cases', () => {
    it('names every missing variable in one error', () => {
      expect(() => readConfig({})).toThrow(/VITE_QREW_API_URL is not set.*VITE_TURNSTILE_SITE_KEY/);
    });

    it('rejects an API URL that is not http(s)', () => {
      expect(() => readConfig({ ...valid, VITE_QREW_API_URL: 'not a url' })).toThrow(
        /VITE_QREW_API_URL is not an http\(s\) URL/,
      );
      expect(() => readConfig({ ...valid, VITE_QREW_API_URL: 'javascript:alert(1)' })).toThrow(
        /not an http\(s\) URL/,
      );
    });
  });
});
