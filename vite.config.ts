import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the app from https://<user>.github.io/scorm-builder/
// BASE can be overridden for local previews: `BASE=/ npm run build`
const base = process.env.BASE ?? '/scorm-builder/'

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    outDir: 'docs',
    // Le player est bâti dans public/player : il est recopié ici avec le reste
    // du dossier public, donc vider docs/ à chaque build est sans risque.
    emptyOutDir: true,
  },
})
