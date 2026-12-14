/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// The demo runs against the package's source, not its build, so `npm run dev`
// needs no library build first and edits to the package reload at once.
// - 'ai-react-date-picker' is the package's public entry, as a customer imports it.
// - '@package-src/...' reaches internals the package does not export (the adapter
//   object and default config the workbench needs). Demo only; never published.
// Keep these in step with "paths" in tsconfig.app.json, so builds and type checks use the same source.
const packageSrc = fileURLToPath(new URL('../../packages/ai-react-date-picker/src', import.meta.url))

// The public demo site (`npm run build:site`) is served by GitHub Pages under the
// repository's name, so its links and assets need that base path. Every other build uses '/'.
const SITE_BASE = '/ai-react-date-picker/'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'site' ? SITE_BASE : '/',
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^ai-react-date-picker$/, replacement: `${packageSrc}/index.ts` },
      { find: /^@package-src\//, replacement: `${packageSrc}/` },
    ],
  },
  server: {
    // Chat requests go to the sample ASP.NET Core host (server/samples/SampleHost).
    proxy: { '/api': 'http://localhost:5180' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // Tests live in tests/, mirroring src/, so src/ holds only product code; a test left in src/ is not run.
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['./tests/test-setup.ts'],
    // Undo vi.spyOn, vi.stubGlobal and vi.stubEnv after every test, even one that fails.
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: { include: ['src/**'], reporter: ['text', 'html'] },
  },
}))
