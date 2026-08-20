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
  `sorting`, `keypoints`) — un bloc `video` n'en tient pas lieu ;
- jamais la même mécanique principale dans deux boucles consécutives ;
- un seul bloc `hero`, en tout premier écran du module ;
- 3 paragraphes maximum par bloc `narrative`, 90 mots maximum par paragraphe ;
- identifiants de questions uniques ;
- illustrations : SVG inline dans `assets`, `viewBox` obligatoire, aucun `<script>`,
  aucune URL externe, moins de 40 Ko, palette limitée aux tokens du thème.

Signalé sans bloquer, mais à respecter : un emoji au maximum par paragraphe ou par
ligne, un bloc `video` par boucle au maximum et jamais en première ni dernière
position, et un `narrativeContext.role` présent.

## À renseigner sur chaque nouveau cours

- `narrativeContext.role` : le rôle donné au participant dès l'écran d'ouverture,
  repris dans les débriefings et dans la synthèse ;
- `narrativeContext.stakeGauge.label` : ce qui progresse au fil du module ;
- `summary.decisionProfile.enabled` : le portrait est calculé par le player à partir
  des choix réellement faits, il n'est pas rédigé à la génération ;
- `viewBox` sur chaque bloc `hotspots`, identique à celui du SVG référencé ;
- `audio` : laisser `{}`. Le player lit l'écran avec la voix du navigateur ; un
  fichier n'est utile que si une vraie voix a été enregistrée.

## Consignes de rédaction

- On s'adresse à quelqu'un d'intelligent qui ne connaît pas encore le sujet.
  Jamais condescendant, jamais jargonnant.
- Un mot technique est soit remplacé, soit défini à sa première apparition, en une phrase.
- Toujours préférer un exemple chiffré concret à une formulation générale.
- Phrases courtes. Une idée par paragraphe.
- Pas de « il est important de noter que », pas de « dans le monde d'aujourd'hui ».
- Le feedback des questions a le ton d'un formateur bienveillant : jamais « Faux ».
- Chaque question doit être répondable à partir du contenu de sa propre boucle.
- Le module est lu à voix haute par le player : écrire des phrases qui passent à l'oral.
- Un emoji pertinent au maximum par paragraphe ou par ligne, jamais purement décoratif.

## Thème

**Fond clair.** Le bleu domine, l'orange n'accentue que des éléments secondaires.

Fond `#FFFFFF` / `#F4F7FA`, bleu `#002C49`, textes `#0A2A40`, `#3E5872` et `#54708C`,
orange d'accent `#C34024`, vert `#0F7A57`, rouge `#C92A50`.

L'orange de marque `#FF6633` ne passe pas 4,5:1 sur blanc : il est réservé aux aplats
décoratifs. Dès qu'une couleur porte du texte ou du sens, c'est `#C34024`.
Les illustrations sont dessinées pour un fond blanc : jamais de trait clair sur
fond transparent.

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
- Inventer une vidéo : un bloc `video` ne référence qu'une vidéo déjà présente dans
  les sources fournies.
- Ajouter un type de bloc sans son rendu dans `src/player/blocks.ts` **et** son test.
- Introduire une ressource externe (CDN, police distante, image distante) où que ce soit :
  un paquet SCORM doit fonctionner dans un intranet fermé.
- Éditer à la main les fichiers produits par le build à la racine
  (`index.html`, `assets/`, `player/`, `fonts/`) : ils sont régénérés par
  `npm run build`. La page d'entrée de développement est `app/index.html`.
- Committer une modification du player ou de l'interface sans avoir relancé
  `npm run build` : le site publié serait en retard sur les sources.
