import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: join(import.meta.dirname, '..'),
  test: {
    include: ['tests/**/*.test.ts'],
    env: {
      DISCORD_TOKEN: 'test-token',
      DISCORD_CLIENT_ID: 'test-client-id',
      HENRIKDEV_API_KEY: '',
      GIPHY_API_KEY: '',
      LOG_LEVEL: 'silent',
    },
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['service/**/*.ts'],
      exclude: [
        'service/**/*.generated.ts',
        'service/build/**',
        'service/**/*.types.ts',
        'service/index.ts',
        'service/deploy.ts',
      ],
      reporter: ['text-summary', 'text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});
