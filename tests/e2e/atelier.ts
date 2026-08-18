import { test as base } from '@playwright/test'
import { ACCESS_DIGEST, ACCESS_KEY } from '../../src/lib/access'

/**
 * L'atelier est protégé par un écran d'entrée. Les tests qui portent sur le reste
 * de l'application le franchissent d'avance ; l'écran lui-même a son propre test.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(
      ([key, digest]) => window.localStorage.setItem(key, digest),
      [ACCESS_KEY, ACCESS_DIGEST] as const,
    )
    await use(page)
  },
})

export { expect } from '@playwright/test'
