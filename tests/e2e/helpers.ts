import { expect, type Page } from '@playwright/test'
export async function start(page: Page, now = '2027-03-10T14:00:00-04:00') {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.clock.install({ time: new Date(now) })
  await page.goto('/')
  await page.getByLabel('Seu nome').fill('Teste')
  await page.getByRole('button', { name: 'Começar' }).click()
  await expect(page.getByRole('heading', { name: 'Boa tarde, Teste' })).toBeVisible()
  return errors
}
export const ROUTES = ['/', '/rotina', '/metas', '/habitos', '/financeiro', '/estudos', '/carreira', '/diario', '/leituras', '/revisao', '/retrospectiva', '/configuracoes']
