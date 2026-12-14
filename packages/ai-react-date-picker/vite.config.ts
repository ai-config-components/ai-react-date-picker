/// <reference types="vitest/config" />
// Library build for the npm package (render and config mode), and its tests.
// The demo app has its own config in apps/demo. Output goes to lib/.
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import packageJson from './package.json' with { type: 'json' }

const schemaPath = new URL('../../schemas/react-datepicker.config.schema.json', import.meta.url)

// Not bundled: the customer's app installs these (peer or regular dependencies).
const externalPackages = [
  ...Object.keys(packageJson.peerDependencies),
  ...Object.keys(packageJson.dependencies),
]

/** A package import such as "react/jsx-runtime" or "date-fns/locale"; CSS is always bundled. */
function isExternal(id: string): boolean {
  if (id.endsWith('.css')) return false
  return externalPackages.some((name) => id === name || id.startsWith(`${name}/`))
}

/** Ships the config schema as lib/schema.json for the "./schema.json" export. */
function copySchema(): Plugin {
  return {
    name: 'copy-config-schema',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'schema.json', source: readFileSync(schemaPath, 'utf8') })
    },
  }
}

export default defineConfig({
  plugins: [react(), copySchema()],
  publicDir: false,
  build: {
    outDir: 'lib',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'style',
    },
    rolldownOptions: {
      external: isExternal,
    },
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
})
