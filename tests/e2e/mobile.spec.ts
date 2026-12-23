import { expect, test } from '@playwright/test'
import { ROUTES, start } from './helpers'
test('no celular nada estoura a largura e o menu leva a todas as áreas', async ({ page }) => {
  const errors = await start(page)
  for (const r of ROUTES) {
    await page.goto(r); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), r).toBeLessThanOrEqual(0)
    await page.screenshot({ path: `.e2e/telas/celular${r.replace('/', '-')}.png`, fullPage: true })
  }
  await page.getByRole('button', { name: 'Mais' }).click(); await page.getByRole('dialog').getByRole('link', { name: 'Diário' }).click()
  await expect(page.getByRole('heading', { name: 'Diário', level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})
