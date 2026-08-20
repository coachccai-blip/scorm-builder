import { test as base } from '@playwright/test'
import { ACCESS_DIGEST, ACCESS_KEY } from '../../src/lib/access'

/**
 * L'atelier est protégé par un écran d'entrée. Les tests qui portent sur le reste
 * de l'application le franchissent d'avance ; l'écran lui-même a son propre test.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    // Le script s'exécute dans chaque document, y compris l'about:blank
    // transitoire d'une iframe, où le stockage local n'est pas accessible.
    await page.addInitScript(
      ([key, digest]) => {
        try {
          window.localStorage.setItem(key, digest)
        } catch {
          /* document sans origine : rien à déverrouiller ici */
        }
      },
      [ACCESS_KEY, ACCESS_DIGEST] as const,
    )
    await use(page)
  },
})

export { expect } from '@playwright/test'
