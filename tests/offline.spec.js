import { test, expect } from '@playwright/test'
test('la PWA instalada conserva recursos y permite jugar tras recargar sin red', async ({
  page,
  context,
}) => {
  const site = process.env.TEST_SITE || 'http://localhost:5183/'
  await page.goto(site)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const manifest = await page.evaluate(async () => {
    const url = document.querySelector('link[rel="manifest"]').href
    const data = await (await fetch(url)).json()
    return {
      start: new URL(data.start_url, url).href,
      icons: await Promise.all(
        data.icons.map(
          async (icon) => (await fetch(new URL(icon.src, url))).ok,
        ),
      ),
    }
  })
  expect(manifest.start).toBe(new URL('./', site).href)
  expect(manifest.icons).toEqual([true, true])
  await context.setOffline(true)
  await page.reload()
  await page
    .getByRole('button', { name: 'En solitario Explora el tablero libre' })
    .click()
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await page.locator('[data-square="e2"]').click()
  await page.locator('[data-square="e4"]').click()
  await expect(page.locator('.notation')).toContainText('e4')
  await page.reload()
  await expect(page.locator('[data-square="e4"] .piece')).toHaveCount(1)
})
