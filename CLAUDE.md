# Notes pour Claude Code

## Ce qu'on te demandera le plus souvent

Ajouter ou modifier une formation, c'est-à-dire écrire **un seul fichier** :
`src/content/courses/<slug>.json`. Rien d'autre. Pas de composant, pas de CSS, pas de
route — le player sait déjà rendre ce JSON.

Le nom du fichier doit être `<slug>.json` avec le même `slug` que dans le document :
un test le vérifie.

## Règles à respecter

Le schéma fait autorité : `src/lib/schema.ts`. Les points qui font échouer la validation :

- 3 à 4 boucles ;
- 5 questions au maximum sur tout le module, 3 au maximum par boucle ;
- au moins un bloc interactif par boucle (`hotspots`, `slider-sim`, `branching`,
  `sorting`, `keypoints`) ;
- jamais la même mécanique principale dans deux boucles consécutives ;
- un seul bloc `hero`, en tout premier écran du module ;
- 3 paragraphes maximum par bloc `narrative`, 90 mots maximum par paragraphe ;
- identifiants de questions uniques ;
- un emoji au maximum par texte ;
- illustrations : SVG inline dans `assets`, `viewBox` obligatoire, aucun `<script>`,
  aucune URL externe, moins de 40 Ko, palette limitée aux tokens du thème.

## Consignes de rédaction

- On s'adresse à quelqu'un d'intelligent qui ne connaît pas encore le sujet.
  Jamais condescendant, jamais jargonnant.
- Un mot technique est soit remplacé, soit défini à sa première apparition, en une phrase.
- Toujours préférer un exemple chiffré concret à une formulation générale.
- Phrases courtes. Une idée par paragraphe.
- Pas de « il est important de noter que », pas de « dans le monde d'aujourd'hui ».
- Le feedback des questions a le ton d'un formateur bienveillant : jamais « Faux ».
- Chaque question doit être répondable à partir du contenu de sa propre boucle.

## Thème

Le bleu domine, l'orange n'accentue que des éléments secondaires — jamais l'inverse.
Fond `#001624` / `#002235`, bleu `#002C49`, textes `#eaf1f7` et `#a7bacb`,
accent `#FF6633`, vert `#35d39a`, rouge `#ff5f7e`.

## Avant de conclure

```bash
npm test
```

Les tests valident **toutes** les formations du dépôt : schéma, contrôles avant export,
synopsis, prompt de vignette, cohérence du nom de fichier. Si la validation échoue,
corrige le JSON — ne modifie ni le schéma ni le player.

Pour toucher au player (`src/player/`), lancer en plus :

```bash
npm run build && npm run test:e2e
```

## Ce qu'il ne faut pas faire

- Générer du HTML ou du JS de cours : le cours est **toujours** du JSON.
- Ajouter un type de bloc sans son rendu dans `src/player/blocks.ts` **et** son test.
- Introduire une ressource externe (CDN, police distante, image distante) où que ce soit :
  un paquet SCORM doit fonctionner dans un intranet fermé.
- Éditer à la main les fichiers produits par le build à la racine
  (`index.html`, `assets/`, `player/`, `fonts/`) : ils sont régénérés par
  `npm run build`. La page d'entrée de développement est `app/index.html`.
- Committer une modification du player ou de l'interface sans avoir relancé
  `npm run build` : le site publié serait en retard sur les sources.
