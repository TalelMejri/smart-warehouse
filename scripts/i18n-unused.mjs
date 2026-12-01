// Lists translation keys that no source file uses (static t('key'), t(`prefix.${x}`) prefixes, or a quoted 'a.b' key).
// Usage: node scripts/i18n-unused.mjs [--list]
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execSync } from 'node:child_process'

const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, p + k + '.') : [p + k]))
execSync('npx --yes esbuild src/i18n/locales/en.ts --format=esm --outfile=node_modules/.tmp/i18n-en.mjs --log-level=error')
const en = flat((await import(pathToFileURL(join(process.cwd(), 'node_modules/.tmp/i18n-en.mjs')).href)).default)

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const used = new Set()
const prefixes = []
const sources = [...walk('src'), 'server/assistant.ts'].filter((f) => /\.(tsx?)$/.test(f) && !f.includes('locales'))
for (const f of sources) {
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(/['"`]([a-zA-Z]+(?:\.[\w-]+)+)['"`]/g)) used.add(m[1])
  for (const m of src.matchAll(/`([a-zA-Z]+(?:\.[\w-]+)*)\.\$\{/g)) prefixes.push(m[1] + '.')
}
// Keys built from dynamic lists in the i18n check script.
const check = readFileSync('scripts/check-i18n.mjs', 'utf8')
for (const m of check.matchAll(/'([\w.]+)':\s*\[([^\]]*)\]|\b(\w+):\s*\[([^\]]*)\]/g)) {
  const p = m[1] ?? m[3]
  for (const v of (m[2] ?? m[4]).matchAll(/'([^']+)'/g)) used.add(`${p}.${v[1]}`)
}
const unused = en.filter((k) => !used.has(k) && !prefixes.some((p) => k.startsWith(p)))
const groups = {}
for (const k of unused) {
  const g = k.split('.').slice(0, 2).join('.')
  groups[g] = (groups[g] ?? 0) + 1
}
console.log(`unused keys: ${unused.length}`)
console.log(process.argv.includes('--list') ? unused.join('\n') : Object.entries(groups).map(([g, n]) => `${g} (${n})`).join('\n'))
