import { defineConfig, devices } from '@playwright/test'

/**
 * Les tests de bout en bout tournent contre l'application construite,
 * servie comme sur GitHub Pages : le site est monté à la racine, et ses
 * chemins sont relatifs, donc il fonctionnerait aussi dans un sous-dossier.
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  // Un seul worker : le conteneur de test partage peu de cœurs, et deux navigateurs
  // en parallèle rendaient la lecture des animations du player instable.
  workers: 1,
  fullyParallel: false,
  retries: 1,
  reporter: [['list']],
  // Le conteneur d'exécution est lent : une vérification d'actionnabilité y prend
  // parfois plus d'une seconde. Les délais sont dimensionnés pour cela, pas pour
  // masquer une instabilité du player.
  expect: { timeout: 10_000 },
  use: {
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    baseURL: 'http://127.0.0.1:4173/',
    trace: 'off',
    // Chromium est déjà présent dans l'environnement : on ne retélécharge rien.
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : undefined,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
