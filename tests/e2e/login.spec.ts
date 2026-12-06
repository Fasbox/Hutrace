import { expect, test } from '@playwright/test'

test('muestra acceso privado sin credenciales simuladas', async ({ page }) => {
  await page.goto('/login')
  await expect(page).toHaveTitle('Hutrace')
  await expect(page.getByRole('heading', { name: 'Acceso privado' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('El inicio de sesión no está disponible')
})

test('no produce desplazamiento horizontal en móvil', async ({ page }) => {
  await page.goto('/login')
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflows).toBe(false)
})

test('abrir una ruta privada directamente lleva al inicio de sesión', async ({ page }) => {
  await page.goto('/inicio')
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('heading', { name: 'Acceso privado' })).toBeVisible()
})
