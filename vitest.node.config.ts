import { defineConfig } from 'vitest/config';

// vmThreads: with the folder opened as "c:\..." (lowercase drive), the default pool loads vitest twice
// and every test file fails with "Cannot read properties of undefined (reading 'config')".
export default defineConfig({
  test: { include: ['test/node/**/*.test.ts', 'test/server/**/*.test.ts'], environment: 'node', pool: 'vmThreads' },
});
