import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';

// Bản build chạy từ file:// nên CSP phải nằm trong HTML. Bản dev nhận CSP từ main process.
const productionCsp: Plugin = {
  name: 'production-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        // Radix đặt vị trí menu và hộp thoại bằng style inline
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
