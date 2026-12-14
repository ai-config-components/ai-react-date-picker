// Runs after `tsc -p tsconfig.lib.json`. The source uses extensionless relative imports (Vite and
// "moduleResolution": "bundler" allow them), and tsc copies them into the .d.ts files as they are.
// A customer whose TypeScript uses "moduleResolution": "node16" or "nodenext" cannot resolve an
// extensionless import, so every type from the package would silently become `any`. This adds the
// extension those resolvers need: "./x" becomes "./x.js", and a folder import "./x" becomes "./x/index.js".
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const typesDir = path.resolve(import.meta.dirname, '../lib/types')
const relativeImport = /(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]*)\2/g

function declarationFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return declarationFiles(full)
    return entry.name.endsWith('.d.ts') ? [full] : []
  })
}

function withExtension(file, specifier) {
  if (/\.(js|json|css)$/.test(specifier)) return specifier
  const target = path.resolve(path.dirname(file), specifier)
  if (existsSync(`${target}.d.ts`)) return `${specifier}.js`
  if (existsSync(path.join(target, 'index.d.ts'))) return `${specifier}/index.js`
  throw new Error(`${path.relative(typesDir, file)}: cannot find the declaration file for '${specifier}'`)
}

let changed = 0
for (const file of declarationFiles(typesDir)) {
  const text = readFileSync(file, 'utf8')
  const updated = text.replace(
    relativeImport,
    (_, before, quote, specifier) => `${before}${quote}${withExtension(file, specifier)}${quote}`,
  )
  if (updated !== text) {
    writeFileSync(file, updated)
    changed++
  }
}
console.log(`add-declaration-extensions: ${changed} declaration files updated`)
