import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/test/pwa-register.ts', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'api/**/*.test.ts'],
    // pure logic runs in node; UI tests opt into jsdom with a `@vitest-environment jsdom` comment
    environment: 'node',
    setupFiles: ['src/test/setup.ts'],
  },
})
