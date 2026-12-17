/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// API_TARGET is used only by the dev and preview proxies; it is never bundled (no VITE_ prefix).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // The college demonstration preview (src/preview/) exists only when VITE_DEMO_PREVIEW=true; otherwise its entry
  // is swapped for an empty stand-in, so none of it reaches a normal build (scripts/verify-no-demo.mjs checks).
  const demo = env.VITE_DEMO_PREVIEW === 'true';
  const proxy = { '/api': { target: env.API_TARGET || 'http://localhost:4000', changeOrigin: false } };
  return {
    plugins: [react(), tailwindcss()],
    resolve: demo ? {} : { alias: [{ find: /^(.*)\/preview\/entry$/, replacement: '$1/preview/entry.off' }] },
    server: { port: 5274, strictPort: true, proxy },
    preview: { port: 4274, strictPort: true, proxy },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
