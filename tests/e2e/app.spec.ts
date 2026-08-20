import { expect, test } from './atelier'

test('la galerie affiche les formations archivées', async ({ page }) => {
  await page.goto('#/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('360Learning')
  await expect(page.getByRole('heading', { name: 'Le CIR en 8 minutes' })).toBeVisible()
  await expect(page.getByText('formations archivées')).toBeVisible()
})

test('la recherche filtre la galerie', async ({ page }) => {
  await page.goto('#/')
  const cards = page.locator('article')
  const before = await cards.count()
  await page.getByLabel('Rechercher une formation').fill('zzzz-introuvable')
  await expect(page.getByText('Aucune formation ne correspond')).toBeVisible()
  await page.getByLabel('Rechercher une formation').fill('')
  await expect(cards).toHaveCount(before)
})

test('les contrôles avant export sont au vert sur le module de référence', async ({ page }) => {
  await page.goto('#/f/cir-decouverte?onglet=controles')
  await expect(page.getByRole('heading', { name: 'Prêt à exporter' })).toBeVisible()
  await expect(page.getByText('0 bloquants')).toBeVisible()
})

test('l’export SCORM produit un zip téléchargeable', async ({ page }) => {
  await page.goto('#/f/cir-decouverte?onglet=controles')
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.getByRole('button', { name: 'Exporter le SCORM' }).last().click(),
  ])
  expect(download.suggestedFilename()).toBe('cir-decouverte-scorm12.zip')
  await expect(page.getByText(/Paquet produit/)).toBeVisible()
})

test('les livrables proposent le synopsis et le prompt de vignette', async ({ page }) => {
  await page.goto('#/f/cir-decouverte?onglet=livrables')
  await expect(page.getByRole('heading', { name: /Prompt de vignette/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Synopsis du cours/ })).toBeVisible()
  // Le prompt impose la palette du thème clair, orange d'accent compris.
  await expect(page.getByText('#C34024', { exact: false }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Objectifs pédagogiques' })).toBeVisible()
})

test('l’éditeur retouche un texte et bloque un schéma cassé', async ({ page }) => {
  await page.goto('#/f/cir-decouverte?onglet=editeur')
  const title = page.getByLabel('Titre', { exact: true })
  await expect(title).toBeVisible()
  await title.fill('Le CIR en 8 minutes — révisé')
  await expect(page.getByText('modifications non enregistrées')).toBeVisible()
  await title.fill('')
  await expect(page.getByText(/erreur\(s\) de schéma/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
})

test('la consigne de création reprend le brief saisi', async ({ page }) => {
  await page.goto('#/nouvelle')
  await page.getByPlaceholder('ex. le Crédit d’Impôt').fill('Le CII pour les consultants')
  await expect(page.locator('pre').first()).toContainText('Le CII pour les consultants')
  await expect(page.locator('pre').first()).toContainText("POINT D'ARRÊT")
  await expect(page.getByText('le-cii-pour-les-consultants.json').first()).toBeVisible()
})
