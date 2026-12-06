/// <reference types="node" />

import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { Buffer } from 'node:buffer'
import { env } from 'node:process'
import type { Database } from '../../src/types/database.generated'

test('edita páginas y administra archivos privados en el workspace', async ({ page, request }, info) => {
  const origin = env.VITE_SUPABASE_URL!
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY!
  const supabase = createClient<Database>(origin, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)

  const suffix = info.project.name + '-' + String(info.retry)
  const title = 'Manual ' + suffix
  await page.goto('/documentos')
  await page.getByRole('button', { name: 'Nuevo documento' }).click()
  await page.getByLabel('Título').fill(title)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()

  await page.getByRole('button', { name: 'Insertar bloque' }).click()
  await expect(page.getByText('Aviso', { exact: true })).toBeVisible()
  await page.getByText('Aviso', { exact: true }).click()
  const editor = page.getByLabel('Contenido del documento')
  await page.keyboard.insertText('Anota')
  await expect(editor).toContainText('Anota')
  await expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible()

  const documentUrl = page.url()
  await page.reload()
  await expect(page.getByLabel('Contenido del documento')).toContainText('Anota')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport?.width ?? 1600)
  await editor.click()
  await editor.evaluate((root) => {
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jcIoAAAAASUVORK5CYII='), (char) => char.charCodeAt(0))
    const clipboard = new DataTransfer()
    clipboard.items.add(new File([bytes], 'captura.png', { type: 'image/png' }))
    root.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }))
  })
  await expect(editor.locator('img[src^="blob:"]')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: /^Guardado$/ })).toBeVisible()
  await page.reload()
  await expect(editor.locator('img[src^="blob:"]')).toBeVisible()
  await page.getByRole('button', { name: 'Nueva subpágina' }).click()
  await page.getByLabel('Título').fill('Subpágina ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Subpágina ' + suffix })).toBeVisible()
  await expect(page.getByRole('article').getByRole('link', { name: title })).toBeVisible()

  await page.goto('/archivos')
  const name = 'anexo-' + suffix + '.txt'
  const payload = { name, mimeType: 'text/plain', buffer: Buffer.from('Información privada ' + suffix) }
  await page.getByLabel('Seleccionar archivos').setInputFiles(payload)
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible()
  await page.getByLabel('Seleccionar archivos').setInputFiles(payload)
  await expect(page.getByText('Archivo disponible.', { exact: true })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: name })).toHaveCount(1)
  const { data } = await supabase.from('attachments').select('storage_path').eq('display_name', name).single()
  if (!data) throw new Error('No se encontró el archivo subido.')
  const blocked = await request.get(origin + '/storage/v1/object/public/private-files/' + data.storage_path, { headers: { apikey: key } })
  expect(blocked.ok()).toBe(false)
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar ' + name }).click()
  expect((await downloading).suggestedFilename()).toBe(name)
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Enviar a la papelera ' + name }).click()
  await page.getByRole('button', { name: 'Papelera', exact: true }).click()
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Restaurar' }).click()
  await page.getByRole('button', { name: 'Biblioteca' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible()

  await page.goto(documentUrl)
  await expect(page.getByLabel('Contenido del documento')).toContainText('Anota')
})
