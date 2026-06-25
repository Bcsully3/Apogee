import { defineConfig } from 'vitest/config'

// Pure-math validation suite. The lib functions have no DOM/WebGL dependencies,
// so they run in a plain node environment.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
