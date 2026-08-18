import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Le site est construit **à la racine du dépôt** : c'est ce que GitHub Pages
 * sert pour ce projet (branche `main`, dossier racine). La page d'entrée de
 * développement vit donc dans `app/`, pour ne pas être écrasée par le build.
 *
 * `base: './'` rend le site indépendant du chemin sur lequel il est monté :
 * il fonctionne à la racine du domaine comme dans un sous-dossier.
 */
export default defineConfig({
  base: './',
  root: 'app',
  publicDir: '../public',
  plugins: [react()],
  build: {
    outDir: '..',
    // Vider la racine du dépôt serait catastrophique : `scripts/clean-site.mjs`
    // supprime les seuls chemins produits par le build, avant chaque build.
    emptyOutDir: false,
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name]-[hash][extname]',
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
      },
    },
  },
})
