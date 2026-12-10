import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';

// The built app runs from file://, so the CSP has to be in the HTML. In dev the main process sends
// it.
const productionCsp: Plugin = {
  name: 'production-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        // Radix positions menus and dialogs with inline styles
        content:
          "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
};

export default defineConfig({
  main: {},
  preload: {},
  renderer: { plugins: [react(), tailwindcss(), productionCsp] },
});
