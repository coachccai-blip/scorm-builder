import { defineConfig } from 'vite'

/**
 * The player is built once, on its own, as a dependency-free IIFE bundle.
 * The exact same two files are used by:
 *   - the in-app LMS preview (loaded in an iframe)
 *   - every SCORM package produced by the exporter
 * Improving the player therefore improves every archived course retroactively.
 */
export default defineConfig({
  // Le player n'a pas de dossier public à lui : sans cela, Vite recopierait
  // `public/` dans `public/player/`.
  publicDir: false,
  build: {
    outDir: 'public/player',
    emptyOutDir: false, // preview.html vit ici aussi
    cssCodeSplit: false,
    lib: {
      entry: 'src/player/index.ts',
      name: 'LeytonPlayer',
      formats: ['iife'],
      fileName: () => 'player.js',
    },
    rollupOptions: {
      output: {
        assetFileNames: 'player.css',
      },
    },
  },
})
