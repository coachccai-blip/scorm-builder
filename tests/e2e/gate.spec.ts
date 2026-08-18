import { expect, test } from '@playwright/test'

/** Ce test-ci n'utilise pas le contournement : il vérifie l'écran d'entrée lui-même. */

test('l’atelier est masqué tant que le mot de passe n’a pas été saisi', async ({ page }) => {
  await page.goto('#/')
  await expect(page.getByRole('heading', { name: 'Accès réservé' })).toBeVisible()
  // Aucune formation ne doit transparaître avant l'entrée.
  await expect(page.getByText('Le CIR en 8 minutes')).toHaveCount(0)
  await expect(page.locator('article')).toHaveCount(0)
})

test('un mauvais mot de passe est refusé sans ouvrir l’atelier', async ({ page }) => {
  await page.goto('#/')
  await page.getByLabel('Mot de passe de l’atelier').fill('mauvais mot de passe')
  await page.getByRole('button', { name: 'Entrer' }).click()
  await expect(page.getByRole('alert')).toContainText('incorrect')
  await expect(page.getByRole('heading', { name: 'Accès réservé' })).toBeVisible()
})

test('le bon mot de passe ouvre l’atelier, et l’accès est retenu', async ({ page }) => {
  await page.goto('#/')
  await page.getByLabel('Mot de passe de l’atelier').fill('A1Z2E3R4T5Y6U7I8O9P0+')
  await page.getByRole('button', { name: 'Entrer' }).click()

  await expect(page.getByRole('heading', { name: 'Le CIR en 8 minutes' })).toBeVisible()

  // Un rechargement ne redemande pas le mot de passe.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Le CIR en 8 minutes' })).toBeVisible()

  // Le bouton « Verrouiller » referme l'atelier.
  await page.getByRole('button', { name: 'Verrouiller' }).click()
  await expect(page.getByRole('heading', { name: 'Accès réservé' })).toBeVisible()
})

test('une formation directement adressée reste protégée', async ({ page }) => {
  await page.goto('#/f/cir-decouverte?onglet=livrables')
  await expect(page.getByRole('heading', { name: 'Accès réservé' })).toBeVisible()
  await expect(page.getByText('Prompt de vignette')).toHaveCount(0)
})
