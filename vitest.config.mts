import { defineConfig } from 'vitest/config';

// Chỉ chạy test của dự án này, không bao giờ chạy code trong references/
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'] },
});
