import { defineConfig, devices } from '@playwright/test'

// Usa o Google Chrome já instalado; não é preciso baixar navegadores.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 40_000,
  expect: { timeout: 6000 },
  use: { baseURL: 'http://localhost:4173', channel: 'chrome', locale: 'pt-BR', timezoneId: 'America/Cuiaba' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 860 } }, testIgnore: /mobile/ },
    { name: 'celular', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: /mobile/ },
  ],
  // O modo "e2e" ignora .env.local para que os testes nunca toquem nos dados reais.
  webServer: { command: 'npx vite build --mode e2e --outDir .e2e/app && npx vite preview --outDir .e2e/app --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
})
