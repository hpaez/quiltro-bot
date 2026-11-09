import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The project root, not this folder: the tests import the code of `service/` and `api/`.
  root: join(import.meta.dirname, '..'),
  test: {
    include: ['tests/**/*.test.ts'],
    // The bot validates its variables when it is imported: these are only for the tests.
    env: {
      DISCORD_TOKEN: 'test-token',
      DISCORD_CLIENT_ID: 'test-client-id',
      // Empty means "not set", whatever the .env of the machine says.
      HENRIKDEV_API_KEY: '',
      GIPHY_API_KEY: '',
      LOG_LEVEL: 'silent',
    },
    // Calls are cleared between tests, and spies put the real function back.
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      // Every file of the bot, tested or not, so the numbers are honest.
      include: ['service/**/*.ts', 'api/**/*.ts'],
      exclude: [
        // Written by `npm run generate`, and the script that writes them.
        'service/**/*.generated.ts',
        'service/build/**',
        // Types only (and the constants that go with them), nothing runs.
        'service/**/*.types.ts',
        'api/**/*.types.ts',
        // Entry points that only start the bot or register its commands.
        'service/index.ts',
        'service/deploy.ts',
      ],
      reporter: ['text-summary', 'text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      // `npm run test:coverage` (and the Coverage check of every PR) fails when a number falls
      // below these. They are a floor a little under today's coverage, so it can only go up:
      // when it improves, raise them in the same PR. Every layer has its own floor, so a
      // layer cannot fall behind while the others keep the total high.
      thresholds: {
        'statements': 97,
        'branches': 92,
        'functions': 97,
        'lines': 97,
        'api/**': {
          statements: 97,
          branches: 92,
          functions: 97,
          lines: 97,
        },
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
