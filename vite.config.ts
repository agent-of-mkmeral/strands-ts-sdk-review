/**
 * Vite config for browser examples.
 *
 * Usage: npm run dev:11  (starts dev server for example 11)
 *
 * Vite handles TypeScript compilation, HMR, and bundling automatically.
 * Each example has a public/index.html that loads src/browser.ts as a module.
 */

import { defineConfig } from 'vite';

export default defineConfig({
  root: '.', // Overridden by CLI arg per example
  server: {
    port: 3000,
    open: true,
  },
  resolve: {
    alias: {
      // Ensure shared code resolves correctly
      '@shared': '/shared',
    },
  },
  build: {
    target: 'esnext',
    sourcemap: true,
  },
  define: {
    // Polyfill process.env for libraries that check it
    'process.env.NODE_DEBUG': 'undefined',
  },
});
