import { defineConfig, devices } from '@playwright/test'

const workspace = process.env.HUTRACE_TEST_WORKSPACE === '1'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: workspace ? 'workspace.spec.ts' : 'login.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: 'html',
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'on-first-retry' },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: workspace ? process.env.VITE_SUPABASE_URL ?? '' : '',
      VITE_SUPABASE_PUBLISHABLE_KEY: workspace ? process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '' : '',
    },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 5'] } },
  ],
})
