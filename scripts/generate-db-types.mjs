import { execFileSync } from 'node:child_process'
import { log } from 'node:console'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { execPath } from 'node:process'
import { URL } from 'node:url'

const require = createRequire(import.meta.url)
const cli = require.resolve('supabase/dist/supabase.js')
const typesDir = new URL('../src/types/', import.meta.url)

const output = execFileSync(execPath, [cli, 'gen', 'types', '--schema', 'public'], {
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
  stdio: ['ignore', 'pipe', 'inherit'],
})

if (!output.includes('export type Database')) {
  throw new Error('Supabase no devolvió tipos TypeScript del esquema.')
}

mkdirSync(typesDir, { recursive: true })
const normalized = output.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trimEnd() + '\n'
writeFileSync(new URL('database.generated.ts', typesDir), normalized, 'utf8')
log('Tipos generados en src/types/database.generated.ts')
