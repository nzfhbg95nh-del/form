import { expect, test, type Page } from '@playwright/test'

// La carte et le voyage d'image en image, sur une fausse bibliothèque (la partie Windows de Form est simulée).

/** Une image unie (BMP) dont la couleur dépend du nom du fichier. */
function flat(seed: number): Buffer {
  const w = 40
  const h = 30
  const b = Buffer.alloc(54 + w * h * 3)
  b.write('BM')
  b.writeUInt32LE(b.length, 2)
  b.writeUInt32LE(54, 10)
  b.writeUInt32LE(40, 14)
  b.writeInt32LE(w, 18)
  b.writeInt32LE(h, 22)
  b.writeUInt16LE(1, 26)
  b.writeUInt16LE(24, 28)
  for (let i = 54; i < b.length; i += 3) {
    b[i] = (seed * 67) % 256
    b[i + 1] = (seed * 131) % 256
    b[i + 2] = (seed * 29) % 256
  }
  return b
}

async function openMap(page: Page, count = 1500) {
  await page.route('**/__img/**', (r) => r.fulfill({ contentType: 'image/bmp', body: flat(Number(/(\d+)\.jpg/.exec(r.request().url())?.[1] ?? 0)) }))
  await page.goto('/')
  await expect(page.getByRole('tab').first()).toBeVisible()
  await page.evaluate((n) => {
    const rows = Array.from({ length: n }, (_, i) => {
      const a = (i % 7) * 0.9 + ((i * 7919) % 100) / 300
      const r = 300 + ((i * 104729) % 900)
      const v = new Float32Array([Math.cos(a), Math.sin(a), ((i * 31) % 100) / 400])
      return { id: `ig:compte:${i}`, rel: `a/${String(i).padStart(5, '0')}.jpg`, x: Math.cos(a) * r, y: Math.sin(a) * r, vec: btoa(String.fromCharCode(...new Uint8Array(v.buffer))) }
    })
    const file = (r: (typeof rows)[number]) => ({ rel: r.rel, kind: 'image', width: 40, height: 30, duration: null, thumb: r.rel, thumb_ok: 1, missing: 0 })
    const select = (sql: string, args: unknown[]) => {
      if (/lib_embeddings/.test(sql) && /e\.vec/.test(sql)) return rows.filter((r) => r.rel > String(args[1])).slice(0, 2000).map((r) => ({ block: r.id, rel: r.rel, vec: r.vec }))
      if (/FROM lib_map/.test(sql)) return rows.map((r) => ({ block_id: r.id, x: r.x, y: r.y }))
      if (/FROM lib_files WHERE block_id/.test(sql)) return rows.filter((r) => r.id === args[0]).map(file)
      if (/COUNT\(/i.test(sql) && !/first_kind/.test(sql)) return [{ n: 0 }]
      if (/first_kind/.test(sql)) return rows.map((r, i) => ({ ...file(r), id: r.id, source: 'instagram', owner: `compte${i}`, board: null, origin_url: '', kind: 'image', published_at: null, status: 'ok', first_kind: 'image', n: 1 }))
      return []
    }
    Object.assign(window, {
      __TAURI_INTERNALS__: {
        convertFileSrc: (p: string) => '/__img/' + encodeURIComponent(p),
        transformCallback: () => 0,
        invoke: async (cmd: string, a: { query?: string; values?: unknown[] }) => {
          if (cmd === 'plugin:sql|load') return 'db'
          if (cmd === 'plugin:sql|select') return select(a.query ?? '', a.values ?? [])
          if (cmd === 'plugin:sql|execute') return [0, 0]
          if (cmd === 'thumbs_dir') return 'C:\\t'
          return null
        },
      },
    })
  }, count)
  await page.evaluate(async () => {
    const url = '/src/biblio/store/grid.ts'
    const { useGrid } = await import(/* @vite-ignore */ url)
    await useGrid.getState().load().catch((e: unknown) => console.error('load', e))
  })
  await page.locator('aside').getByRole('button', { name: 'Carte', exact: true }).click()
  await expect(page.getByText(/images$/).first()).toBeVisible()
  await page.waitForTimeout(1500)
}

const detail = (page: Page) => page.getByRole('dialog', { name: 'Détail' })
const activeTab = (page: Page) => page.getByRole('tab', { selected: true })
const panel = (page: Page) => page.getByLabel('Image choisie')

/** Clique sur la carte jusqu'à tomber sur une image. */
async function pickOne(page: Page) {
  const box = (await page.locator('canvas').first().boundingBox())!
  const similar = panel(page).getByRole('button', { name: 'Voir dans Tout' })
  for (let k = 0; k < 60 && !(await similar.isVisible()); k++) {
    await page.mouse.click(box.x + box.width * (0.3 + ((k * 7) % 40) / 100), box.y + box.height * (0.3 + ((k * 11) % 40) / 100))
    await page.waitForTimeout(60)
  }
  await expect(similar).toBeVisible()
}

test('« Voir dans Tout » ouvre un onglet, on voyage, puis on revient sur chaque image', async ({ page }) => {
  await openMap(page)
  await pickOne(page)
  const before = await page.getByRole('tab').count()
  await panel(page).getByRole('button', { name: 'Voir dans Tout' }).click()
  await expect(detail(page)).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(before + 1)
  await expect(detail(page).getByRole('button', { name: 'Retour' })).toHaveCount(0)

  const names = [await activeTab(page).innerText()]
  const scroller = detail(page).locator('> div').nth(1)
  for (let i = 0; i < 2; i++) {
    await expect(detail(page).getByText('Images similaires')).toBeVisible()
    await scroller.evaluate((el) => { el.scrollTop = 500 })
    await page.waitForTimeout(150)
    await detail(page).locator('.cursor-pointer.overflow-hidden').nth(5).evaluate((el) => (el as HTMLElement).click()) // sans que le test fasse défiler lui-même
    await expect.poll(() => activeTab(page).innerText()).not.toBe(names[i])
    names.push(await activeTab(page).innerText())
  }
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'test-results/voyage.png' })
  await expect(page.getByRole('tab')).toHaveCount(before + 1)

  await detail(page).getByRole('button', { name: 'Retour' }).click()
  await expect(activeTab(page)).toContainText(names[1])
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(500) // on retrouve l'endroit où l'on était
  await page.keyboard.press('Alt+ArrowLeft')
  await expect(activeTab(page)).toContainText(names[0])
  await detail(page).getByRole('button', { name: 'Suivant' }).click()
  await expect(activeTab(page)).toContainText(names[1])

  // Fermer ferme l'onglet et ramène à la Carte, restée où elle était ; Ctrl+Maj+T retrouve l'image.
  await page.keyboard.press('Escape')
  await expect(detail(page)).toHaveCount(0)
  await expect(page.getByRole('tab')).toHaveCount(before)
  await expect(activeTab(page)).toContainText('Carte')
  await expect(panel(page).getByRole('button', { name: 'Voir dans Tout' })).toBeVisible()
  await page.keyboard.press('Control+Shift+T')
  await expect(detail(page)).toBeVisible()
  await expect(activeTab(page)).toContainText(names[1])
  await page.keyboard.press('Control+w')
  await expect(activeTab(page)).toContainText('Carte')
  await expect(panel(page).getByRole('button', { name: 'Voir dans Tout' })).toBeVisible()
})

test('image ouverte par-dessus la carte : voyager puis fermer ramène à la carte', async ({ page }) => {
  await openMap(page)
  await pickOne(page)
  await panel(page).getByRole('button', { name: 'Ouvrir', exact: true }).click()
  await detail(page).locator('.cursor-pointer.overflow-hidden').nth(3).click()
  await expect(detail(page).getByRole('button', { name: 'Retour' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detail(page)).toHaveCount(0)
  await expect(activeTab(page)).toContainText('Carte')
  await expect(panel(page).getByRole('button', { name: 'Voir dans Tout' })).toBeVisible()
})

test("clic droit sur l'image de la colonne : le menu de Form", async ({ page }) => {
  await openMap(page)
  await pickOne(page)
  await panel(page).getByTitle(/Ouvrir dans un nouvel onglet/).click({ button: 'right' })
  await expect(page.getByRole('button', { name: "Copier l'image" })).toBeVisible()
  await expect(page.getByRole('button', { name: "Voir dans l'Explorateur" })).toBeVisible()
  await page.screenshot({ path: 'test-results/carte-menu.png' })
})

test('retour au voyage sur la carte, et vues à plusieurs zooms', async ({ page }) => {
  await openMap(page)
  await pickOne(page)
  const title = panel(page).locator('.text-lg').first()
  const first = await title.innerText()
  await panel(page).getByRole('button', { name: 'Similaire', exact: true }).click()
  await expect(title).not.toHaveText(first)
  await panel(page).getByRole('button', { name: 'Retour' }).click()
  await expect(title).toHaveText(first)
  await panel(page).getByRole('button', { name: 'Fermer' }).click()
  await panel(page).getByRole('button', { name: 'Retour' }).click()
  await expect(title).toHaveText(first)
  await panel(page).getByRole('button', { name: 'Fermer' }).click()
  const box = (await page.locator('canvas').first().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(700)
    await page.screenshot({ path: `test-results/carte-zoom-${i}.png` })
    await page.mouse.wheel(0, -120)
  }
})

test("l'image s'affiche en même temps que son onglet, et ne reste jamais par-dessus un autre onglet", async ({ page }) => {
  await openMap(page)
  await pickOne(page)
  // À chaque image dessinée pendant l'ouverture : la grille « Tout » ne doit pas se voir avant l'image.
  await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { __seen: seen })
    const t0 = performance.now()
    const look = () => {
      if (!document.querySelector('[role=dialog][aria-label="Détail"]')) seen.push([...document.querySelectorAll('h1')].filter((h) => h.offsetParent).map((h) => h.textContent).join())
      if (performance.now() - t0 < 1200) requestAnimationFrame(look)
    }
    look()
  })
  await panel(page).getByRole('button', { name: 'Voir dans Tout' }).click()
  await expect(detail(page)).toBeVisible()
  await page.waitForTimeout(1300)
  const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen)
  expect(new Set(seen)).toEqual(new Set(['Carte']))

  // « Voir sur la carte » retourne sur l'onglet de la Carte (pas une deuxième), « Retour à l'image » sur celui de l'image.
  await detail(page).getByRole('button', { name: /sur la carte/i }).click()
  await expect(activeTab(page)).toContainText('Carte')
  await expect(page.getByRole('tab')).toHaveCount(2)
  await page.getByRole('button', { name: /Retour à l'image/ }).click()
  await expect(detail(page)).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(2)

  // Une image ouverte par-dessus la Carte disparaît quand on passe à un autre écran.
  await page.keyboard.press('Escape')
  await panel(page).getByRole('button', { name: 'Ouvrir', exact: true }).click()
  await expect(detail(page)).toBeVisible()
  await page.locator('aside').getByRole('button', { name: 'Tout', exact: true }).click({ button: 'right' })
  await page.getByText('Ouvrir dans un nouvel onglet').click()
  await expect(activeTab(page)).toContainText('Tout')
  await expect(detail(page)).toHaveCount(0)
})

test('la carte cachée rend la mémoire de ses images, et se redessine pareil au retour', async ({ page }) => {
  await page.addInitScript(() => {
    const live = new Set<ImageBitmap>()
    Object.assign(window, { __live: live })
    const make = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>
    Object.assign(window, { createImageBitmap: async (...a: unknown[]) => { const b = await make(...a); live.add(b); return b } })
    const close = ImageBitmap.prototype.close
    ImageBitmap.prototype.close = function () { live.delete(this); close.call(this) }
  })
  await page.clock.install()
  await openMap(page)
  const live = () => page.evaluate(() => (window as unknown as { __live: Set<ImageBitmap> }).__live.size)
  const canvas = page.locator('canvas').first()
  await expect.poll(live).toBeGreaterThan(50)
  await page.waitForTimeout(1500)
  const before = await canvas.screenshot()
  const count = await live()

  await page.locator('aside').getByRole('button', { name: 'Accueil', exact: true }).click()
  await page.clock.fastForward(30_000)
  expect(await live()).toBe(count) // un aller-retour rapide ne recharge rien
  await page.clock.fastForward(31_000)
  await expect.poll(live).toBe(0)

  await page.locator('aside').getByRole('button', { name: 'Carte', exact: true }).click()
  await expect.poll(live).toBe(count)
  await page.waitForTimeout(1500)
  expect((await canvas.screenshot()).equals(before)).toBe(true)
})
