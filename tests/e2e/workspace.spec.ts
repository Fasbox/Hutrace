/// <reference types="node" />

import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createClient } from '@supabase/supabase-js'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { env } from 'node:process'
import type { Database } from '../../src/types/database.generated'

function pdfFixture(label: string) {
  const content = '0.2 0.3 0.5 rg\n8 8 104 104 re f\n%' + label + '\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 120 120] /Contents 4 0 R >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
  ]
  let pdf = '%PDF-1.4\n'
  const positions = objects.map((item, index) => {
    const offset = pdf.length
    pdf += (index + 1) + ' 0 obj\n' + item + '\nendobj\n'
    return String(offset).padStart(10, '0') + ' 00000 n \n'
  })
  return Buffer.from(pdf + 'xref\n0 5\n0000000000 65535 f \n' + positions.join('') +
    'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF\n')
}

test('edita páginas y administra archivos privados en el workspace', async ({ page, request }, info) => {
  const origin = env.VITE_SUPABASE_URL!
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY!
  const supabase = createClient<Database>(origin, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión (' + (login.error?.code ?? 'sin sesión') + ').')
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
  const reserved = page.waitForResponse((response) => response.ok() && response.url().endsWith('/rpc/reserve_attachment'))
  await page.getByLabel('Seleccionar archivos').setInputFiles(payload)
  await reserved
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

  const pdf = 'guia-' + suffix + '.pdf'
  await page.getByLabel('Seleccionar archivos').setInputFiles({ name: pdf, mimeType: 'application/pdf', buffer: pdfFixture(suffix) })
  await page.getByRole('button', { name: 'Ver ' + pdf }).click()
  await expect(page.getByLabel('Vista de la página 1')).toHaveAttribute('width', '192')
  await page.getByRole('button', { name: 'Cerrar vista previa' }).click()

  await page.goto(documentUrl)
  await expect(page.getByLabel('Contenido del documento')).toContainText('Anota')
})

test('registra bitácora, recursos, eventos y busca desde la paleta', async ({ page }, info) => {
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)

  const suffix = info.project.name + '-' + String(info.retry)
  const projectName = 'Proyecto Zafiro ' + suffix
  const created = await supabase.from('projects').insert({ name: projectName }).select('id').single()
  if (!created.data) throw new Error('No se pudo crear el proyecto de prueba.')
  const project = '/proyectos/' + created.data.id

  await page.goto(project + '?panel=bitacora')
  await page.getByRole('button', { name: 'Nueva entrada' }).click()
  await page.getByLabel('Título').fill('Reunión inicial ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Reunión inicial ' + suffix })).toBeVisible()

  await page.goto(project + '?panel=recursos')
  await page.getByRole('button', { name: 'Nuevo recurso' }).click()
  await page.getByLabel('Nombre').fill('Guía ' + suffix)
  await page.getByLabel('Enlace').fill('https://example.com/guia')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Guía ' + suffix)).toBeVisible()

  await page.goto('/calendario')
  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  await page.getByLabel('Título').fill('Entrega ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect.poll(async () => (await supabase.from('events').select('id').eq('title', 'Entrega ' + suffix)).data?.length).toBe(1)

  await page.goto('/notas')
  await page.getByRole('button', { name: 'Nueva nota' }).click()
  await page.getByLabel('Título').fill('Idea ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Idea ' + suffix })).toBeVisible()

  await page.goto('/inicio')
  await expect(page.getByRole('heading', { name: 'Actividad reciente' })).toBeVisible()
  await page.keyboard.press('Control+K')
  await page.getByPlaceholder(/Buscar secciones/).fill('zafiro')
  await page.getByRole('button', { name: new RegExp(projectName) }).click()
  await expect(page).toHaveURL(new RegExp(project))
})

test('restaura y elimina definitivamente desde la papelera', async ({ page }, info) => {
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)

  const suffix = info.project.name + '-' + String(info.retry)
  const project = await supabase.from('projects').insert({ name: 'Papelera ' + suffix }).select('id').single()
  if (!project.data) throw new Error('No se pudo crear el proyecto de prueba.')
  const task = await supabase.from('tasks').insert({ project_id: project.data.id, title: 'Tarea borrada ' + suffix }).select('id').single()
  const resource = await supabase.from('resources').insert({ project_id: project.data.id, name: 'Recurso borrado ' + suffix, url: 'https://example.com/' + suffix, category: 'reference' }).select('id').single()
  if (!task.data || !resource.data) throw new Error('No se pudieron crear los datos de prueba.')
  expect((await supabase.rpc('trash_task', { task_key: task.data.id })).error).toBeNull()
  expect((await supabase.from('resources').update({ deleted_at: new Date().toISOString() }).eq('id', resource.data.id)).error).toBeNull()

  await page.goto('/papelera')
  await expect(page.getByText('Tarea borrada ' + suffix)).toBeVisible()
  await page.getByRole('button', { name: 'Restaurar Tarea borrada ' + suffix }).click()
  await expect(page.getByText('Tarea borrada ' + suffix)).toHaveCount(0)
  await expect.poll(async () => (await supabase.from('tasks').select('deleted_at').eq('id', task.data.id).single()).data?.deleted_at).toBeNull()

  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Eliminar definitivamente Recurso borrado ' + suffix }).click()
  await expect(page.getByText('Recurso borrado ' + suffix)).toHaveCount(0)
  await expect.poll(async () => (await supabase.from('resources').select('id').eq('id', resource.data.id)).data?.length).toBe(0)

  await page.goto('/archivos')
  const name = 'purga-' + suffix + '.txt'
  await page.getByLabel('Seleccionar archivos').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from('Se borra ' + suffix) })
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible()
  const stored = await supabase.from('attachments').select('id,storage_path').eq('display_name', name).single()
  if (!stored.data) throw new Error('No se encontró el archivo subido.')
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Enviar a la papelera ' + name }).click()
  await page.goto('/papelera')
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Eliminar definitivamente ' + name }).click()
  await expect(page.getByText(name)).toHaveCount(0)
  await expect.poll(async () => (await supabase.from('attachments').select('id').eq('id', stored.data.id)).data?.length).toBe(0)
  const folder = stored.data.storage_path.split('/').slice(0, -1).join('/')
  const listed = await supabase.storage.from('private-files').list(folder)
  expect(listed.data?.some((object) => object.name === stored.data.id)).toBe(false)
})

test('exporta un respaldo verificable de datos y archivos', async ({ page }, info) => {
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)
  const suffix = info.project.name + '-' + String(info.retry)
  const created = await supabase.from('clients').insert({ name: 'Cliente respaldo ' + suffix }).select('id').single()
  if (!created.data) throw new Error('No se pudo crear el cliente de prueba.')

  await page.goto('/archivos')
  const name = 'respaldo-' + suffix + '.txt'
  const content = 'Contenido ' + suffix
  await page.getByLabel('Seleccionar archivos').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(content) })
  await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible()

  await page.goto('/configuracion')
  const dataDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar datos' }).click()
  const dataPath = await (await dataDownload).path()
  const data = unzipSync(readFileSync(dataPath))
  const manifest = JSON.parse(strFromU8(data['manifest.json']!)) as { format: string; version: number; kind: string; entries: { path: string; sha256: string }[]; counts: Record<string, number> }
  expect(manifest).toMatchObject({ format: 'hutrace-backup', version: 1, kind: 'data' })
  for (const entry of manifest.entries) expect(createHash('sha256').update(data[entry.path]!).digest('hex')).toBe(entry.sha256)
  const clients = JSON.parse(strFromU8(data['data/clients.json']!)) as { name: string }[]
  expect(clients.some((row) => row.name === 'Cliente respaldo ' + suffix)).toBe(true)

  const fileDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar archivos' }).click()
  const files = unzipSync(readFileSync(await (await fileDownload).path()))
  const stored = Object.entries(files).find(([path]) => path.endsWith('/' + name))
  expect(stored && strFromU8(stored[1])).toBe(content)
})

test('las rutas privadas no desbordan y no tienen violaciones graves de accesibilidad', async ({ page }, info) => {
  test.setTimeout(180_000)
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)

  const routes = ['/inicio', '/proyectos', '/tareas', '/clientes', '/documentos', '/notas', '/calendario', '/archivos', '/tiempo', '/finanzas', '/papelera', '/configuracion']
  const problems: string[] = []
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme })
    for (const route of routes) {
      await page.goto(route)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }))
      if (width.scroll > width.view) problems.push(theme + ' ' + route + ': desborda horizontalmente (' + width.scroll + ' > ' + width.view + ')')
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      for (const violation of results.violations.filter((item) => item.impact === 'serious' || item.impact === 'critical')) {
        problems.push(theme + ' ' + route + ': ' + violation.id + ' x' + violation.nodes.length + ' ' + (violation.nodes[0]?.target.join(' ') ?? ''))
      }
    }
  }
  expect(problems, info.project.name).toEqual([])
})

test('registra tiempo con temporizador y entrada manual', async ({ page }, info) => {
  test.setTimeout(90_000)
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)
  const suffix = info.project.name + '-' + String(info.retry)
  const name = 'Tiempo ' + suffix
  const project = await supabase.from('projects').insert({ name }).select('id').single()
  if (!project.data) throw new Error('No se pudo crear el proyecto de prueba.')
  await supabase.from('tasks').insert({ project_id: project.data.id, title: 'Tarea cronometrada ' + suffix })

  await supabase.rpc('stop_timer')
  await page.goto('/tiempo')
  await page.getByLabel('Proyecto').first().selectOption({ label: name })
  await page.getByLabel('Tarea').selectOption({ label: 'Tarea cronometrada ' + suffix })
  await page.getByLabel('En qué trabajas').fill('Maquetación ' + suffix)
  await page.getByRole('button', { name: 'Iniciar' }).click()
  await expect(page.getByRole('group', { name: 'Temporizador en curso' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('group', { name: 'Temporizador en curso' })).toBeVisible()
  await page.getByRole('button', { name: 'Detener' }).click()
  await expect(page.getByText('Maquetación ' + suffix, { exact: true })).toBeVisible()
  await expect.poll(async () => (await supabase.from('time_entries').select('ended_at').eq('project_id', project.data.id)).data?.filter((row) => row.ended_at).length).toBe(1)

  await page.getByRole('button', { name: 'Entrada manual' }).click()
  await page.getByLabel('Descripción').fill('Reunión ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Reunión ' + suffix, { exact: true })).toBeVisible()

  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Enviar a la papelera la entrada Reunión ' + suffix }).click()
  await expect(page.getByText('Reunión ' + suffix, { exact: true })).toHaveCount(0)
  await page.goto('/papelera')
  await expect(page.getByText('Reunión ' + suffix, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Restaurar Reunión ' + suffix }).click()
  await expect(page.getByText('Reunión ' + suffix, { exact: true })).toHaveCount(0)
  await page.goto('/proyectos/' + project.data.id + '?panel=tiempo')
  await expect(page.getByText('Reunión ' + suffix, { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Por tarea' })).toBeVisible()
})

test('restaura una versión anterior de un documento', async ({ page }, info) => {
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)
  const suffix = info.project.name + '-' + String(info.retry)
  const created = await supabase.from('documents').insert({ title: 'Historial ' + suffix }).select('id').single()
  if (!created.data) throw new Error('No se pudo crear el documento de prueba.')
  const block = (text: string) => [{ type: 'paragraph', content: [{ type: 'text', text, styles: {} }] }]
  expect((await supabase.rpc('save_document_revision', { document_id: created.data.id, expected_revision: 1, next_content: block('Texto original ' + suffix) })).error).toBeNull()
  expect((await supabase.rpc('save_document_revision', { document_id: created.data.id, expected_revision: 2, next_content: block('Texto cambiado ' + suffix) })).error).toBeNull()

  await page.goto('/documentos?doc=' + created.data.id)
  await expect(page.getByLabel('Contenido del documento')).toContainText('Texto cambiado ' + suffix)
  await page.getByRole('button', { name: 'Historial de versiones' }).click()
  await expect(page.getByText('Texto original ' + suffix)).toBeVisible()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: /^Restaurar la versión del/ }).first().click()
  await expect(page.getByLabel('Contenido del documento')).toContainText('Texto original ' + suffix)
  await expect.poll(async () => (await supabase.from('documents').select('plain_text').eq('id', created.data.id).single()).data?.plain_text).toContain('Texto original')
})

test('registra ingresos, gastos y tarifa y calcula el resultado', async ({ page }, info) => {
  const supabase = createClient<Database>(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  const login = await supabase.auth.signInWithPassword({ email: env.HUTRACE_TEST_EMAIL!, password: env.HUTRACE_TEST_PASSWORD! })
  if (!login.data.session) throw new Error('El propietario de prueba no pudo iniciar sesión.')
  await page.addInitScript((session) => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
  }, login.data.session)
  const suffix = info.project.name + '-' + String(info.retry)
  const project = await supabase.from('projects').insert({ name: 'Finanzas ' + suffix }).select('id').single()
  if (!project.data) throw new Error('No se pudo crear el proyecto de prueba.')
  const started = new Date(Date.now() - 2 * 3600_000).toISOString()
  expect((await supabase.from('time_entries').insert({ project_id: project.data.id, started_at: started, ended_at: new Date(Date.now() - 3600_000).toISOString() })).error).toBeNull()

  await page.goto('/proyectos/' + project.data.id + '?panel=finanzas')
  await page.getByRole('textbox', { name: 'Tarifa por hora' }).fill('50000')
  await page.getByRole('button', { name: 'Guardar tarifa' }).click()
  await expect.poll(async () => (await supabase.from('project_rates').select('hourly_rate_minor').eq('project_id', project.data.id).single()).data?.hourly_rate_minor).toBe(5000000)

  await page.getByRole('button', { name: 'Nuevo movimiento' }).click()
  await page.getByLabel('Importe').fill('200000')
  await page.getByLabel('Descripción').fill('Anticipo ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Anticipo ' + suffix)).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo movimiento' }).click()
  await page.getByLabel('Tipo').selectOption('expense')
  await page.getByLabel('Importe').fill('30000,50')
  await page.getByLabel('Descripción').fill('Dominio ' + suffix)
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Dominio ' + suffix)).toBeVisible()
  await expect(page.getByLabel('Resumen en COP')).toContainText(/169\.999,5/)
  await expect(page.getByLabel('Resumen en COP')).toContainText('50.000')

  await page.getByRole('button', { name: 'Nuevo movimiento' }).click()
  await page.getByLabel('Importe').fill('1.000')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'separadores de miles' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()

  await page.goto('/finanzas')
  await expect(page.getByRole('link', { name: 'Finanzas ' + suffix })).toBeVisible()
})
