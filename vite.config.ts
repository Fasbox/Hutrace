import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // Vitest usa su propia caché: compartir node_modules/.vite con el build la dejaba corrupta y rompía las pruebas de forma intermitente.
  cacheDir: process.env['VITEST'] ? 'node_modules/.vitest-cache' : 'node_modules/.vite',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    // El editor por bloques (~1 MB) solo se descarga al abrir documentos; el resto de chunks debe seguir bajo 500 kB.
    chunkSizeWarningLimit: 1100,
    rolldownOptions: {
      output: {
        // Separa las dependencias estables para que se cacheen aparte y el código de la aplicación sea ligero.
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'vendor-supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
            { name: 'vendor-query', test: /node_modules[\\/]@tanstack[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: ['src/types/**', 'src/main.tsx'],
    },
  },
})
