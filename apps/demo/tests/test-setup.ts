import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'

// Testing Library unmounts rendered components after each test by itself (globals: true).
// Mocks and stubbed globals are restored by restoreMocks and unstubGlobals in vite.config.ts.
// Fake timers are not, so switch them off here: a test that fails cannot leak them.
afterEach(() => {
  vi.useRealTimers()
})
