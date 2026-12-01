import { defineConfig } from 'vitest/config'

/** Firestore security-rules tests (need the emulator: `npm run test:rules`). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['firestore-tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
    // Bundle the Firebase SDK through Vite so firebase/app and firebase/firestore share one registry.
    server: { deps: { inline: [/firebase/, /@firebase/] } },
  },
})
