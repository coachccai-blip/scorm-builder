import type { FrameLocator, Page } from '@playwright/test'
import { expect, test } from './atelier'

/** Le module de référence sert de golden file : il couvre tous les types de blocs. */
const REFERENCE = 'cir-decouverte'

async function openPreview(page: Page): Promise<FrameLocator> {
  await page.goto(`#/f/${REFERENCE}?onglet=apercu`)
  const frame = page.frameLocator('iframe[title*="Aperçu"]')
  await expect(frame.locator('.lp-root')).toBeVisible({ timeout: 15_000 })
  return frame
}

/** Fait ce qu'il faut sur l'écran courant pour pouvoir en sortir. */
async function satisfyScreen(frame: FrameLocator) {
  // Certaines questions demandent d'abord de déclarer sa confiance.
  const confidence = frame.locator('.lp-confidence-btn:not(.is-picked)').first()
  if (await confidence.count()) await confidence.click()

  const option = frame.locator('.lp-option:not([disabled])').first()
  if (await option.count()) {
    await option.click()
    return
  }
  const hot = frame.locator('.lp-hot')
  if (await hot.count()) {
    await hot.first().click()
    return
  }
  const choice = frame.locator('.lp-choice:not([disabled])').first()
  if (await choice.count()) {
    await choice.click()
    return
  }
  const item = frame.locator('.lp-item:not([disabled])').first()
  if (await item.count()) {
    await item.click()
    await frame.locator('.lp-bucket-pick').first().click()
  }
}

test('le module de référence se parcourt en entier et passe en completed', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  const frame = await openPreview(page)

  const counter = frame.locator('.lp-counter')
  const total = Number((await counter.textContent())!.split('/')[1].trim())
  expect(total).toBeGreaterThan(10)

  const next = frame.locator('.lp-foot .lp-btn-primary')

  for (let i = 1; i < total; i++) {
    await satisfyScreen(frame)
    await expect(next).toBeEnabled()
    await next.click()
    // On attend le changement d'écran plutôt qu'un délai : le test suit le player.
    await expect(counter).toHaveText(`${i + 1} / ${total}`)
  }

  // Dernier écran : la synthèse.
  await expect(frame.locator('.lp-takeaways')).toBeVisible()
  await expect(next).toHaveText(/Revoir le module/)

  // Le panneau latéral montre ce qui remonterait au LMS.
  await expect(page.getByText('statut : completed')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Initialize').first()).toBeVisible()

  expect(errors, `erreurs JavaScript : ${errors.join(' | ')}`).toHaveLength(0)
})

test('chaque mécanique interactive répond à la souris', async ({ page }) => {
  const frame = await openPreview(page)
  const next = frame.locator('.lp-foot .lp-btn-primary')
  const counter = frame.locator('.lp-counter')
  const total = Number((await counter.textContent())!.split('/')[1].trim())

  const seen = {
    hotspots: false,
    sorting: false,
    branching: false,
    slider: false,
    quiz: false,
    confidence: false,
    video: false,
  }

  for (let i = 1; i < total; i++) {
    // Un seul geste par écran : c'est celui de la mécanique présente, s'il y en a une.
    if (await frame.locator('.lp-hot').count()) {
      await frame.locator('.lp-hot').first().click()
      await expect(frame.locator('.lp-hot-panel h4')).toBeVisible()
      seen.hotspots = true
    } else if (await frame.locator('.lp-range').count()) {
      const before = await frame.locator('.lp-readout dd').first().textContent()
      await frame.locator('.lp-range').fill('100')
      await expect(frame.locator('.lp-readout dd').first()).not.toHaveText(before ?? '')
      seen.slider = true
    } else if (await frame.locator('.lp-choice:not([disabled])').count()) {
      await frame.locator('.lp-choice:not([disabled])').first().click()
      await expect(frame.locator('.lp-outcome')).toBeVisible()
      seen.branching = true
    } else if (await frame.locator('.lp-item:not([disabled])').count()) {
      await frame.locator('.lp-item:not([disabled])').first().click()
      await frame.locator('.lp-bucket-pick').first().click()
      await expect(frame.locator('.lp-item[data-state]').first()).toBeVisible()
      seen.sorting = true
    } else if (await frame.locator('.lp-video').count()) {
      await expect(frame.locator('.lp-video iframe')).toBeVisible()
      seen.video = true
    } else if (await frame.locator('.lp-confidence').count()) {
      await frame.locator('.lp-confidence-btn').first().click()
      seen.confidence = true
      await frame.locator('.lp-option:not([disabled])').first().click()
      await expect(frame.locator('.lp-why')).toBeVisible()
      seen.quiz = true
    } else if (await frame.locator('.lp-option:not([disabled])').count()) {
      await frame.locator('.lp-option:not([disabled])').first().click()
      await expect(frame.locator('.lp-why')).toBeVisible()
      seen.quiz = true
    }

    await expect(next).toBeEnabled()
    await next.click()
    await expect(counter).toHaveText(`${i + 1} / ${total}`)
  }

  expect(seen).toEqual({
    hotspots: true,
    sorting: true,
    branching: true,
    slider: true,
    quiz: true,
    confidence: true,
    video: true,
  })
})

test('le tri fonctionne entièrement au clavier', async ({ page }) => {
  const frame = await openPreview(page)
  const next = frame.locator('.lp-foot .lp-btn-primary')

  // On avance jusqu'à l'écran de tri.
  const counter = frame.locator('.lp-counter')
  for (let i = 1; i < 20; i++) {
    if (await frame.locator('.lp-item').count()) break
    await satisfyScreen(frame)
    await next.click()
    await expect(counter).toContainText(`${i + 1} /`)
  }
  await expect(frame.locator('.lp-item').first()).toBeVisible()

  const item = frame.locator('.lp-item').first()
  await item.focus()
  await page.keyboard.press('Enter')
  await expect(item).toHaveClass(/is-picked/)

  await frame.locator('.lp-bucket-pick').first().focus()
  await page.keyboard.press('Enter')
  await expect(frame.locator('.lp-item[data-state]').first()).toBeVisible()
})

test('aucun débordement horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto('#/')
  await expect(page.locator('article').first()).toBeVisible()

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)

  const frame = await openPreview(page)
  const inner = await frame.locator('.lp-root').evaluate(
    (node) => node.scrollWidth - node.clientWidth,
  )
  expect(inner).toBeLessThanOrEqual(1)
})

test('la narration est proposée sur chaque écran et ne casse jamais rien', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  const frame = await openPreview(page)
  const listen = frame.locator('.lp-narration .lp-btn').first()
  const speed = frame.locator('.lp-speed')
  const counter = frame.locator('.lp-counter')
  const total = Number((await counter.textContent())!.split('/')[1].trim())
  const next = frame.locator('.lp-foot .lp-btn-primary')

  // L'environnement de test n'a aucune voix installée : le bouton doit rester
  // inoffensif, jamais bloquant, et ne lever aucune exception.
  await expect(speed).toHaveText('×1')
  await speed.click()
  await expect(speed).toHaveText('×1,2')
  await speed.click()
  await expect(speed).toHaveText('×1')

  for (let i = 1; i < total; i++) {
    await expect(listen).toBeVisible()
    await listen.click()
    await listen.click()
    await satisfyScreen(frame)
    await next.click()
    await expect(counter).toHaveText(`${i + 1} / ${total}`)
  }
  await expect(listen).toBeVisible()

  expect(errors, `erreurs JavaScript : ${errors.join(' | ')}`).toHaveLength(0)
})

test('la vidéo s’affiche et ne bloque jamais la navigation', async ({ page }) => {
  const frame = await openPreview(page)
  const next = frame.locator('.lp-foot .lp-btn-primary')
  const counter = frame.locator('.lp-counter')
  const total = Number((await counter.textContent())!.split('/')[1].trim())

  let found = false
  for (let i = 1; i < total; i++) {
    if (await frame.locator('.lp-video').count()) {
      found = true
      const src = await frame.locator('.lp-video iframe').getAttribute('src')
      expect(src).toContain('youtube-nocookie.com/embed/')
      // Aucune obligation de visionnage : on peut passer immédiatement.
      await expect(next).toBeEnabled()
      await expect(frame.locator('.lp-video-note')).toContainText('connexion internet')
      break
    }
    await satisfyScreen(frame)
    await next.click()
    await expect(counter).toHaveText(`${i + 1} / ${total}`)
  }
  expect(found, 'le module de référence doit contenir un écran vidéo').toBe(true)
})

test('la question de confiance précède la réponse', async ({ page }) => {
  const frame = await openPreview(page)
  const next = frame.locator('.lp-foot .lp-btn-primary')
  const counter = frame.locator('.lp-counter')
  const total = Number((await counter.textContent())!.split('/')[1].trim())

  for (let i = 1; i < total; i++) {
    if (await frame.locator('.lp-confidence').count()) {
      // Tant que la confiance n'est pas déclarée, les options restent en attente.
      await expect(frame.locator('.lp-option[data-state="waiting"]').first()).toBeVisible()
      await frame.locator('.lp-confidence-btn').first().click()
      await expect(frame.locator('.lp-option[data-state="waiting"]')).toHaveCount(0)
      await frame.locator('.lp-option:not([disabled])').first().click()
      await expect(frame.locator('.lp-why')).toBeVisible()
      return
    }
    await satisfyScreen(frame)
    await next.click()
    await expect(counter).toHaveText(`${i + 1} / ${total}`)
  }
  throw new Error('aucune question de confiance rencontrée')
})

test('la jauge d’enjeu progresse avec le parcours', async ({ page }) => {
  const frame = await openPreview(page)
  const gauge = frame.locator('.lp-stake-bar i')
  const width = () => gauge.evaluate((node) => node.getBoundingClientRect().width)

  await expect(frame.locator('.lp-stake')).toBeVisible()
  const start = await width()

  const next = frame.locator('.lp-foot .lp-btn-primary')
  const counter = frame.locator('.lp-counter')
  for (let i = 1; i < 5; i++) {
    await satisfyScreen(frame)
    await next.click()
    await expect(counter).toContainText(`${i + 1} /`)
  }
  await expect.poll(width).toBeGreaterThan(start)
})

test('la fin du module offre un profil de décision et l’exploration libre', async ({ page }) => {
  const frame = await openPreview(page)
  const counter = frame.locator('.lp-counter')
  const total = Number((await counter.textContent())!.split('/')[1].trim())
  const next = frame.locator('.lp-foot .lp-btn-primary')

  for (let i = 1; i < total; i++) {
    await satisfyScreen(frame)
    await next.click()
    await expect(counter).toHaveText(`${i + 1} / ${total}`)
  }

  await expect(frame.locator('.lp-profile')).toBeVisible()
  await expect(frame.locator('.lp-explore')).toBeVisible()

  // Rejouer un écran interactif ne change rien à la progression déjà transmise.
  await frame.locator('.lp-replay-list .lp-btn').first().click()
  await expect(frame.locator('.lp-screen')).toBeVisible()
  await expect(page.getByText('statut : completed')).toBeVisible()
})
