# Atelier SCORM — générateur de formations

Application web qui transforme un sujet décrit en prompt en **module de micro-elearning
SCORM 1.2** immersif et gamifié, prêt à importer dans 360Learning —
et qui archive toutes les formations produites sous forme de JSON versionné.

**Application en ligne : https://coachccai-blip.github.io/scorm-builder/**

---

## Le principe d'architecture

**Le cours généré n'est jamais du code.** L'IA produit un seul artefact : un `course.json`
validé par un schéma zod. Un *player* générique, écrit une fois à la main et testé, sait
rendre n'importe quel document conforme.

```
prompt / PPTX / PDF  →  Claude Code  →  course.json (+ SVG inline)
                                            │
                        ┌───────────────────┴────────────────────┐
                        ▼                                        ▼
               aperçu dans l'app                      build SCORM 1.2 (.zip)
               (fausse API LMS)                       player + course.json
```

Conséquences, toutes souhaitables :

- la qualité visuelle et le comportement SCORM ne dépendent pas de l'humeur d'une génération ;
- améliorer le player améliore rétroactivement **toutes** les formations déjà archivées ;
- le JSON est éditable, versionnable, diffable, traduisible ;
- les tests portent sur le player, pas sur chaque cours.

## Où le brief a été adapté

Le brief d'origine décrivait une application Next.js locale appelant `claude -p` en
sous-processus. L'application est ici publiée sur **GitHub Pages**, qui ne sert que du
statique : ni serveur, ni sous-processus. Deux conséquences :

| Brief | Ici |
|---|---|
| Next.js + appels `claude -p` | Application 100 % client (Vite + React) ; **l'atelier prépare la consigne**, Claude Code l'exécute dans le dépôt |
| Archive dans `~/Formations/` + `index.sqlite` | Archive dans `src/content/courses/*.json`, versionnée par git ; retouches non committées gardées dans le navigateur |
| Application locale, donc privée | Site public : un écran d'entrée par mot de passe masque l'interface, sans être un contrôle d'accès (voir « Accès ») |
| Extraction PPTX / PDF côté serveur | Le fichier est déposé dans `sources/` du dépôt et lu par Claude Code |
| SVG dans `assets/svg/*.svg` | SVG inline dans le JSON (`assets`), **ressortis en fichiers** `assets/svg/*.svg` à l'export : le paquet SCORM respecte exactement l'arborescence du brief |

Tout le reste — schéma, bibliothèque de blocs, règles structurelles, contrat SCORM,
contrôles avant export, thème immersif — est conforme au brief.

---

## Démarrer

```bash
npm install
npm run dev          # http://localhost:5173
```

`predev` construit le player avant de lancer l'application : il est bâti à part,
en bundle autonome, parce que ce sont **exactement les mêmes fichiers** qui servent
à l'aperçu et à chaque paquet SCORM produit.

### Tests

```bash
npm test             # unitaires : schéma, suspend_data, manifeste, contrôles, contenus
npm run test:e2e     # bout en bout : écran d'entrée, module de référence, paquet exporté
npm run test:all     # les deux, sur l'application construite
```

Le module de référence `src/content/courses/cir-decouverte.json` sert de *golden file* :
il couvre tous les types de blocs et c'est la première chose à faire tourner après chaque
modification du player.

Si Chromium est déjà installé dans l'environnement, indiquez-le au lieu de le retélécharger :

```bash
CHROMIUM_PATH=/chemin/vers/chrome npm run test:e2e
```

---

## Ajouter ou modifier une formation

Une formation = **un fichier JSON**. Ajouter le fichier suffit à la faire apparaître
dans la galerie.

```
src/content/courses/
├── cir-decouverte.json      module de référence (FR, 4 séquences, tous les blocs)
├── premier-rendez-vous.json (FR, 3 séquences)
└── rd-relief-basics.json    (EN, 3 séquences)
```

Depuis l'application : **Nouvelle formation** → décrire le sujet → *Copier la consigne*.
La consigne produite contient le schéma complet, les règles structurelles, les consignes
de rédaction et la charte. Collez-la dans Claude Code, ouvert à la racine du dépôt.

Pour modifier un cours existant : onglet **Éditeur** → champ « demande une modification ».

Le fichier écrit doit passer `npm test` : la validation du schéma et les contrôles avant
export sont exécutés sur **toutes** les formations du dépôt.

---

## Ce que produit l'application

| Livrable | Où | Contenu |
|---|---|---|
| `<slug>-scorm12.zip` | onglet Contrôles, ou galerie | paquet SCORM 1.2 complet, polices embarquées |
| `<slug>.json` | partout | la source de vérité, autosuffisante |
| `<slug>-synopsis.md` | onglet Livrables | la fiche du cours pour le catalogue du LMS |
| `<slug>-vignette-prompt.txt` | onglet Livrables | prompt prêt à coller dans un générateur d'images |

Le thème est **clair** : fond blanc, bleu dominant, orange en accent secondaire.
Chaque couple couleur / fond porteur de texte tient 4,5:1 et chaque élément graphique
porteur de sens 3:1 — vérifié automatiquement à chaque contrôle avant export.

Le zip contient :

```
<slug>-scorm12.zip
├── imsmanifest.xml        SCORM 1.2, un seul SCO, aucun masteryscore
├── index.html             coquille qui charge le player
├── player/player.js       runtime générique
├── player/player.css      thème immersif sombre
├── course.json            le cours
├── course.js              le même cours, pour une ouverture en file://
├── assets/svg/*.svg       illustrations extraites du JSON
└── fonts/montserrat-*.woff2 + OFL.txt
```

Aucune ressource externe : ni CDN, ni Google Fonts, ni analytics — **à une exception
près**, arbitrée et documentée : un bloc `video` charge une vidéo depuis un domaine
d'une liste blanche (`youtube-nocookie.com`). Les écrans concernés, et eux seuls,
demandent un accès internet ; l'aperçu LMS les signale avant l'export. Tout le reste
fonctionne dans un intranet fermé.

## Ce qui tient l'attention

Le module n'est pas qu'une suite d'écrans : un **rôle** est donné au participant dès
l'ouverture et repris jusqu'à la synthèse, une **jauge d'enjeu** remplace le
pourcentage de progression, un **profil de décision** — calculé à partir des choix
réellement faits, jamais une note — clôt le module, et une **exploration libre** se
débloque une fois terminé. Une **question de confiance** peut précéder un quiz : elle
n'entre pas dans le décompte des questions et n'ajuste que le ton du retour.

Chaque écran propose une **lecture à voix haute**, avec un choix de vitesse (×1 / ×1,2).
Un fichier enregistré est joué s'il existe (`course.audio`) ; sinon le player lit
l'écran avec la voix du navigateur, segment par segment. Aucune lecture ne démarre
seule, et aucune ne continue sur l'écran suivant.

---

## Le contrat SCORM 1.2

| Donnée | Comportement |
|---|---|
| `cmi.core.lesson_status` | `incomplete` au lancement, `completed` quand tous les écrans ont été vus **et** tous les quiz répondus |
| `cmi.core.score.raw` | score sur 100, informatif, ne conditionne rien |
| `cmi.core.lesson_location` | identifiant de l'écran courant |
| `cmi.suspend_data` | écrans vus, réponses, position — format compact, limite stricte de 4 096 caractères |
| `cmi.core.exit` | `suspend` en cours de route, vide une fois le module complété |
| `cmi.interactions.n` | une entrée par question : `id`, `type=choice`, `student_response`, `result` |

Le wrapper cherche `window.API` en remontant `parent` puis `opener` (12 niveaux maximum)
et bascule silencieusement en mode sans suivi hors LMS.

L'onglet **Aperçu LMS** branche une fausse API SCORM et affiche en direct les appels et
l'état CMI : c'est ce panneau qui donne confiance avant l'import.

---

## Accès

L'atelier est protégé par un mot de passe demandé au premier chargement, retenu
ensuite dans le navigateur ; le bouton **Verrouiller**, en pied de page, le
redemande.

À lire avant de s'y fier : le site est **statique**. Le mot de passe n'est pas
vérifié par un serveur — seule son empreinte SHA-256 est publiée, jamais le mot
de passe lui-même, mais l'écran d'entrée ne fait que masquer l'interface dans le
navigateur. C'est une barrière contre les visiteurs de passage, pas un contrôle
d'accès : **le dépôt étant public, n'y publiez aucune formation qui ne pourrait
pas l'être**. Pour un vrai contrôle d'accès, il faudrait un hébergement avec
authentification côté serveur.

Le mot de passe se change dans `src/lib/access.ts`, en y plaçant la nouvelle
empreinte :

```bash
node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" 'nouveau mot de passe'
```

## Publication sur GitHub Pages

Le site construit est écrit **à la racine du dépôt** et committé sur `main` :
c'est ce que sert GitHub Pages pour ce projet
(*Settings → Pages → Deploy from a branch → `main` / `(root)`*).

```bash
npm run build        # nettoie puis régénère index.html, assets/, player/, fonts/
```

Ces fichiers sont du **produit de build** : ne les éditez pas à la main. La page
d'entrée de développement vit dans `app/index.html`, hors de leur chemin.

Les chemins du site sont relatifs (`base: './'`), il fonctionne donc aussi bien à
la racine d'un domaine que dans un sous-dossier. Un `docs/index.html` de
redirection est également committé, pour que le site reste accessible si Pages
est un jour reconfiguré sur le dossier `/docs`.

---

## Structure

```
app/index.html           page d'entrée de développement (hors du chemin du build)
scripts/clean-site.mjs   supprime les fichiers de build avant de les régénérer
src/
├── lib/
│   ├── schema.ts        schéma zod — source unique du typage et de la validation
│   ├── checks.ts        contrôles avant export, bloquants et signalés
│   ├── manifest.ts      imsmanifest.xml + coquille index.html
│   ├── package.ts       construction du zip SCORM (JSZip)
│   ├── svg.ts           validation et nettoyage des illustrations
│   ├── deliverables.ts  synopsis et prompt de vignette
│   ├── prompts.ts       consignes destinées à Claude Code
│   ├── access.ts        écran d'entrée (barrière d'interface, pas de sécurité)
│   └── store.ts         archive : dépôt + retouches locales
├── player/              runtime générique, sans dépendance, CSS autonome
├── components/          interface de l'atelier
└── content/courses/     les formations, une par fichier
```
