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
        'statements': 97,
        'branches': 92,
        'functions': 97,
        'lines': 97,
        'service/commands/**': {
          statements: 98,
          branches: 98,
          functions: 98,
          lines: 98,
        },
        'service/business-logic/**': {
          statements: 98,
          branches: 90,
          functions: 98,
          lines: 98,
        },
        'service/integrations/**': {
          statements: 97,
          branches: 92,
          functions: 97,
          lines: 97,
        },
        'service/database/**': {
          statements: 95,
          branches: 90,
          functions: 95,
          lines: 95,
        },
        'service/events/**': {
          statements: 95,
          branches: 95,
          functions: 95,
          lines: 95,
        },
        'service/helper/**': {
          statements: 95,
          branches: 95,
          functions: 95,
          lines: 95,
        },
        'service/handle-interaction.ts': {
          statements: 95,
          branches: 95,
          functions: 95,
          lines: 95,
        },
      },
    },
  },
});
