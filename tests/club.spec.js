import { test, expect } from '@playwright/test'
const ready = async (p) =>
  expect(p.getByRole('button', { name: 'En línea', exact: true })).toBeVisible({
    timeout: 65000,
  })
async function enter(p) {
  await p.goto('./')
  await ready(p)
}
async function route(p, id) {
  await p.evaluate((id) => (location.hash = id), id)
}
async function pick(p, from, to) {
  await p.locator('[data-square="' + from + '"]').click()
  await p.locator('[data-square="' + to + '"]').click()
}
test('dos perfiles reales sincronizan skins, turnos, reloj, reconexión, Elo e historial', async ({
  browser,
  baseURL,
}) => {
  const contexts = await Promise.all([
    browser.newContext({ baseURL }),
    browser.newContext({ baseURL }),
  ])
  const [a, b] = await Promise.all(contexts.map((c) => c.newPage()))
  try {
    await Promise.all([enter(a), enter(b)])
    for (const [p, look] of [
      [a, 'Doradas'],
      [b, 'Robot'],
    ]) {
      await route(p, 'skins')
      await p.getByRole('button', { name: 'Conjunto ' + look, exact: true }).click()
      await p.getByRole('button', { name: 'Guardar personalización' }).click()
      await expect(p.getByRole('status')).toContainText('guardados')
    }
    for (const p of [a, b]) {
      await route(p, 'online')
      await p
        .getByRole('button', { name: 'Buscar partida', exact: true })
        .click()
    }
    await Promise.all(
      [a, b].map((p) => expect(p.locator('.board')).toBeVisible()),
    )
    const ma = await a.evaluate(() =>
      JSON.parse(localStorage.getItem('rc:last-online')),
    )
    const aid = await a.evaluate(
      () => JSON.parse(localStorage.getItem('rc:profile')).id,
    )
    const w = ma.w.id === aid ? a : b,
      black = w === a ? b : a
    for (const p of [a, b]) {
      await expect(p.locator('[data-square="e1"] .piece')).toHaveAttribute(
        'data-skin',
        w === a ? 'Doradas' : 'Robot',
      )
      await expect(p.locator('[data-square="e8"] .piece')).toHaveAttribute(
        'data-skin',
        w === a ? 'Robot' : 'Doradas',
      )
    }
    await pick(w, 'e2', 'e4')
    await expect(black.locator('[data-square="e4"] .piece')).toHaveCount(1)
    await black.reload()
    await expect(black.locator('[data-square="e4"] .piece')).toHaveCount(1)
    await pick(black, 'e7', 'e5')
    await expect(w.locator('[data-square="e5"] .piece')).toHaveCount(1)
    const states = await Promise.all(
      [w, black].map((p) =>
        p.evaluate(() => JSON.parse(localStorage.getItem('rc:last-online'))),
      ),
    )
    expect(states[0].left).toEqual(states[1].left)
    expect(states[0].ply).toBe(2)
    await black.getByRole('button', { name: 'Rendirse', exact: true }).click()
    await black.getByRole('button', { name: 'Confirmar', exact: true }).click()
    await expect(w.locator('.result')).toContainText('800 → 820')
    await expect(black.locator('.result')).toContainText('800 → 780')
    await route(w, 'historial')
    await expect(w.locator('.history-list')).toContainText('1-0')
    await w.locator('.history-list button').first().click()
    await expect(w.locator('.notation')).toContainText('e5')
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
  }
})
test('sala privada por enlace, acuerdo y revancha sin Elo', async ({
  browser,
  baseURL,
}) => {
  const ca = await browser.newContext({ baseURL }),
    cb = await browser.newContext({ baseURL })
  try {
    const a = await ca.newPage(),
      b = await cb.newPage()
    await enter(a)
    await route(a, 'amigo')
    await a.getByRole('button', { name: 'Crear sala privada' }).click()
    const code = await a.locator('.room-code').innerText()
    await b.goto('./#sala/' + code)
    await expect(a.locator('.board')).toBeVisible()
    await expect(b.locator('.board')).toBeVisible()
    const aWhite = await a.evaluate(
      () =>
        JSON.parse(localStorage.getItem('rc:last-online')).w.id ===
        JSON.parse(localStorage.getItem('rc:profile')).id,
    )
    const white = aWhite ? a : b,
      black = aWhite ? b : a
    await pick(white, 'd2', 'd4')
    await expect(black.locator('[data-square="d4"] .piece')).toHaveCount(1)
    await black.reload()
    await expect(black.locator('[data-square="d4"] .piece')).toHaveCount(1)
    await ready(black)
    await pick(black, 'd7', 'd5')
    await expect(white.locator('[data-square="d5"] .piece')).toHaveCount(1)
    const sync = await Promise.all(
      [a, b].map((p) =>
        p.evaluate(
          () => JSON.parse(localStorage.getItem('rc:last-online')).left,
        ),
      ),
    )
    expect(sync[0]).toEqual(sync[1])
    expect(sync[0].w).toBeLessThan(600000)
    await a.getByRole('button', { name: 'Tablas', exact: true }).click()
    await b.getByRole('button', { name: 'Aceptar tablas' }).click()
    await expect(a.locator('.result')).toContainText('1/2-1/2')
    await expect(a.locator('.result')).not.toContainText('Elo')
    await a.getByRole('button', { name: 'Revancha', exact: true }).click()
    await b.getByRole('button', { name: 'Aceptar revancha' }).click()
    await expect(a.getByText('Juegan blancas')).toBeVisible()
    await a.getByRole('button', { name: 'Rendirse', exact: true }).click()
    await a.getByRole('button', { name: 'Confirmar', exact: true }).click()
    await expect(b.locator('.result')).toBeVisible()
  } finally {
    await ca.close()
    await cb.close()
  }
})
test('tablero local móvil y motor Stockfish', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await enter(page)
  await route(page, 'solo')
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await pick(page, 'e2', 'e4')
  await expect(page.locator('.notation')).toContainText('e4')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.locator('[data-square="e2"] .piece')).toHaveCount(1)
  await page.getByRole('button', { name: 'Rehacer' }).click()
  await expect(page.locator('[data-square="e4"] .piece')).toHaveCount(1)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy()
  await route(page, 'bots')
  await page.getByLabel('Color de tus piezas').selectOption('b')
  await page.getByRole('button', { name: 'Empezar partida' }).click()
  await expect(page.locator('.notation button').first()).toBeVisible({
    timeout: 35000,
  })
})

test('estudio visual: combina piezas y tableros con vista previa', async ({ page }) => {
  await enter(page)
  await route(page, 'skins')
  await page.getByRole('button', {name:'Conjunto Doradas',exact:true}).click()
  await expect(page.locator('[data-square="e1"] .piece')).toHaveAttribute('data-skin','Doradas')
  await page.getByRole('button',{name:'Por pieza',exact:true}).click()
  await page.getByRole('button',{name:'Caballo',exact:true}).click()
  await page.getByRole('button',{name:'Caballo Robot',exact:true}).click()
  await expect(page.locator('[data-square="b1"] .piece')).toHaveAttribute('data-skin','Robot')
  await expect(page.locator('[data-square="e1"] .piece')).toHaveAttribute('data-skin','Doradas')
  await page.getByRole('button',{name:'Tableros',exact:true}).click()
  await page.getByRole('button',{name:'Tablero Azul',exact:true}).click()
  await expect(page.getByRole('button',{name:'Tablero Azul',exact:true})).toHaveAttribute('aria-pressed','true')
  await page.getByRole('button',{name:'Guardar personalización'}).click()
  await expect(page.getByRole('status')).toContainText('guardados')
})
test('el tablero y los dos relojes caben sin desplazar la página', async ({ page }) => {
  await enter(page)
  await route(page,'solo')
  await page.getByRole('button',{name:'Empezar partida'}).click()
  for (const size of [{width:1366,height:768},{width:1024,height:600},{width:390,height:844},{width:360,height:640}]) {
    await page.setViewportSize(size)
    await expect(page.locator('.game-stage .board')).toBeVisible()
    expect(await page.evaluate(()=>{
      const rects=[...document.querySelectorAll('.game-stage .board,.game-stage .clock')].map(el=>el.getBoundingClientRect())
      return rects.length===3 && rects.every(r=>r.top>=0 && r.bottom<=innerHeight+1 && r.left>=0 && r.right<=innerWidth+1) && document.documentElement.scrollHeight<=innerHeight+1
    })).toBeTruthy()
  }
  await pick(page,'e2','e4')
  await expect(page.locator('[data-square="e4"] .piece')).toHaveCount(1)
})
