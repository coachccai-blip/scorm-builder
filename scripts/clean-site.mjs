import { rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Le site construit est écrit à la racine du dépôt, parce que c'est ce que
 * GitHub Pages sert. Vite refuse (à raison) de vider un dossier situé hors de
 * sa racine : on supprime donc nous-mêmes, et seulement, les chemins produits
 * par le build. Toute autre entrée de la racine est laissée intacte.
 */
const BUILT = ['index.html', 'assets', 'player', 'fonts', '.nojekyll', '404.html']

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

for (const entry of BUILT) {
  await rm(join(root, entry), { recursive: true, force: true })
}
console.log(`site nettoyé : ${BUILT.join(', ')}`)
