import { execFileSync, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import process from 'node:process'
import { createClient } from '@supabase/supabase-js'

const cli = './node_modules/.bin/supabase'
const local = JSON.parse(execFileSync(cli, ['status', '--output', 'json'], { encoding: 'utf8' }))
if (local.API_URL !== 'http://127.0.0.1:54321') throw new Error('Esta prueba requiere Supabase aislado en 127.0.0.1.')
const adminKey = local.SECRET_KEY ?? local.SERVICE_ROLE_KEY
const publicKey = local.PUBLISHABLE_KEY ?? local.ANON_KEY
if (!adminKey || !publicKey) throw new Error('No se encontraron las claves del entorno de prueba.')

const admin = createClient(local.API_URL, adminKey, { auth: { persistSession: false, autoRefreshToken: false } })
const email = 'workspace-' + randomUUID() + '@example.test'
const password = randomUUID()
const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
const id = data.user?.id
if (!id || error || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('No se pudo crear al propietario de prueba.')

execFileSync('docker', ['exec', 'supabase_db_Hutrace', 'psql', '-U', 'postgres', '-d', 'postgres',
  '-v', 'ON_ERROR_STOP=1', '-c', "insert into private.authorized_owners (user_id) values ('" + id + "')"], { stdio: 'pipe' })

const run = spawnSync('./node_modules/.bin/playwright', ['test', '--workers=1', '--reporter=line'], {
  stdio: 'inherit',
  env: {
    ...process.env, HUTRACE_TEST_WORKSPACE: '1', VITE_SUPABASE_URL: local.API_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: publicKey, HUTRACE_TEST_EMAIL: email, HUTRACE_TEST_PASSWORD: password,
  },
})
process.exitCode = run.status ?? 1
