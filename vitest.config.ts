import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    // @vercel/kv throws at first touch when these are missing, and Vitest 5
    // touches module exports while loading test files. Dummy values on an
    // unresolvable host: tests that need KV mock it, and anything that slips
    // through fails fast instead of reaching a real store.
    env: {
      KV_REST_API_URL: 'https://kv.test.invalid',
      KV_REST_API_TOKEN: 'test-token',
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
});
