import { ICON_NAMES } from '../player/icons'
import type { Course } from './schema'

/**
 * Les prompts sont le pont avec Claude Code.
 * L'application ne génère pas de texte : elle prépare une consigne complète,
 * autosuffisante, que Claude Code exécute pour écrire un `course.json` dans le dépôt.
 */

export interface CourseBrief {
  subject: string
  audience: string
  lang: 'fr' | 'en'
  minutes: 5 | 8 | 12
  tone: string
  mustCover: string
  sources: string
  slug: string
  reviewPlanFirst: boolean
}

export const DEFAULT_BRIEF: CourseBrief = {
  subject: '',
  audience: 'consultant junior',
  lang: 'fr',
  minutes: 8,
  tone: 'pédagogique, concret, sans jargon',
  mustCover: '',
  sources: '',
  slug: '',
  reviewPlanFirst: true,
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

const SCHEMA_DIGEST = `Le fichier doit respecter exactement ce schéma (validé par zod dans src/lib/schema.ts) :

{
  "schemaVersion": 1,
  "id": "<uuid v4>",
  "slug": "<slug-en-minuscules>",
  "lang": "fr" | "en",
  "title": "...", "subtitle": "...", "audience": "...",
  "estimatedMinutes": <entier 3 à 20>,
  "createdAt": "<date ISO>",
  "tags": ["..."],
  "sources": [{ "type": "prompt" | "pptx" | "pdf", "filename": "...", "pages": 12, "note": "..." }],
  "objectives": ["<3 à 5 objectifs, formulés en verbes d'action>"],
  "assets": { "assets/svg/<nom>.svg": "<markup SVG complet, inline>" },
  "audio": {},                                  // narration pré-enregistrée, laisser vide : le player lit l'écran avec la voix du navigateur
  "theme": { "palette": "clair", "mode": "light", "accentHue": "orange" },
  "narrativeContext": {                         // fil narratif — fortement recommandé
    "role": "<le rôle donné au participant dès l'écran d'ouverture>",
    "stakeGauge": { "label": "<ce qui progresse, ex. Confiance du client>", "startValue": 10, "maxValue": 100 }
  },
  "loops": [ /* 3 à 4 boucles */ {
    "id": "l1", "title": "...", "objective": "...",
    "blocks": [ /* voir la bibliothèque ci-dessous */ ],
    "check": { "questions": [{
      "id": "l1q1", "text": "...", "options": ["...", "..."],
      "answer": <indice de la bonne option>, "why": "<explication valable pour la bonne comme pour la mauvaise réponse>",
      "confidence": {                           // facultatif, ne compte pas dans les 5 questions
        "enabled": true,
        "prompt": "Avant de répondre : vous êtes plutôt sûr, ou vous tentez ?",
        "options": ["Plutôt sûr", "Je tente"]
      }
    }] }
  } ],
  "summary": {
    "takeaways": ["<3 à 5>"],
    "nextSteps": "...",
    "decisionProfile": { "enabled": true }      // portrait non jugeant, calculé par le player
  }
}

BIBLIOTHÈQUE DE BLOCS — un objet { "type": ..., ... } par écran :

- hero        : { title, tagline, figures:[{value,label,icon?}] (2 à 3), visual? }  — un seul, tout premier écran du module
- narrative   : { heading, body:[<1 à 3 paragraphes, 90 mots max chacun>], visual?, callout?:{label,text,emoji?} }
- hotspots    : { heading, svg, viewBox, hint, points:[{x,y,label,text,emoji?}] (3 à 6) }  — x/y en coordonnées du viewBox
- slider-sim  : { heading, intro?, param:{label,min,max,step,unit,default},
                  stages:[{upTo,visualState:"low"|"mid"|"high",readouts:{...},gauge:0-100}] (2 à 4), svg? }
- branching   : { heading, situation, choices:[{label,outcome,quality:"good"|"risky"|"wrong",emoji?}] (2 à 4), debrief }
- sorting     : { mode:"categories"|"pairs"|"order", heading, instructions,
                  buckets:[{id,label,emoji?}] (2 à 4), items:[{text,target,feedback}] (4 à 8) }
- keypoints   : { heading, points:[ "texte" | {text,emoji?,icon?} ] (3 à 4) }
- video       : { heading, provider:"youtube", videoId, caption? }  — uniquement une vidéo déjà
                référencée dans les sources, jamais une vidéo inventée ; une par boucle au maximum,
                ni en première ni en dernière position, et elle ne remplace pas la mécanique interactive

Chaque bloc accepte aussi "emoji" (un seul) et "icon" (icône vectorielle du player).
visual : { "svg": "assets/svg/<nom>.svg", "caption": "...", "animate": "reveal"|"pulse"|"flow"|"none" }

RÈGLES STRUCTURELLES VÉRIFIÉES AUTOMATIQUEMENT — un manquement fait échouer la validation :
- 3 à 4 boucles ;
- 5 questions au maximum sur tout le module, réparties dans les boucles ;
- chaque boucle contient au moins un bloc interactif (hotspots, slider-sim, branching, sorting, keypoints) ;
- deux boucles consécutives n'utilisent pas la même mécanique interactive ;
- un seul bloc hero, en tout premier écran ;
- identifiants de questions uniques ;
- chaque question doit être répondable à partir du contenu de sa propre boucle ;
- un emoji au maximum par texte (signalé, non bloquant) ;
- « viewBox » d'un bloc hotspots identique à celui du SVG référencé, sans quoi les pastilles se déplacent.

ILLUSTRATIONS :
Les SVG sont écrits inline dans "assets", sous la clé "assets/svg/<nom>.svg", et référencés par ce chemin.
Contraintes : SVG pur, attribut viewBox obligatoire, aucun <script>, aucune police externe, aucune URL
externe, moins de 40 Ko. Le thème est **clair** : les illustrations sont dessinées pour un fond blanc.
Palette limitée aux tokens du thème : fond #FFFFFF / #F4F7FA, bleu #002C49, textes #0A2A40, #3E5872
et #54708C, orange d'accent #C34024 (jamais #FF6633 pour du texte ou un trait porteur de sens :
il ne passe pas le seuil de contraste sur blanc), vert #0F7A57, rouge #C92A50.
Jamais de trait clair sur fond transparent : il deviendrait invisible.
Pour un bloc slider-sim, le SVG expose des groupes identifiés #state-low, #state-mid, #state-high
que le player fait apparaître ou disparaître — pas de morphing de chemin, on bascule entre états dessinés.

ICÔNES DISPONIBLES pour le champ "icon" :
${ICON_NAMES.join(', ')}.`

const WRITING_RULES = `CONSIGNES DE RÉDACTION — elles comptent autant que le schéma :
- On s'adresse à quelqu'un d'intelligent qui ne connaît pas encore le sujet. Jamais condescendant, jamais jargonnant.
- Un mot technique est soit remplacé, soit défini à sa première apparition, en une phrase.
- Toujours préférer un exemple chiffré concret à une formulation générale.
- Phrases courtes. Une idée par paragraphe.
- Pas de « il est important de noter que », pas de « dans le monde d'aujourd'hui », pas d'emphase artificielle.
- Le module doit pouvoir se lire à voix haute sans que cela sonne comme une brochure.
- Le feedback des questions a le ton d'un formateur bienveillant : jamais « Faux », jamais de sanction.
- Un emoji pertinent au maximum par paragraphe ou par élément, et seulement quand il aide à repérer l'idée.
- Le module se lit à voix haute : le player propose un bouton de lecture sur chaque écran, et lit
  le texte tel qu'il est écrit. Les tournures qui ne passent pas à l'oral sont à éviter.
- Le fil narratif (narrativeContext.role) est posé au hero, repris dans le débriefing des études de
  cas et dans la synthèse. C'est un habillage : il ne prend jamais le pas sur la clarté pédagogique.`

export function buildCreationPrompt(brief: CourseBrief): string {
  const slug = brief.slug || slugify(brief.subject) || 'nouvelle-formation'
  const plan = brief.reviewPlanFirst
    ? `\n\nPOINT D'ARRÊT — à respecter :
Commence par me présenter, dans ta réponse et sans écrire de fichier :
  1. le cadrage : public, prérequis, 3 à 5 objectifs en verbes d'action, notions clés, idées reçues à corriger, vocabulaire à bannir ou à expliquer ;
  2. le plan : les 3 à 4 boucles, avec pour chacune son titre, son objectif, son angle d'attaque, la mécanique interactive retenue et pourquoi, et la répartition des questions.
Attends ma validation ou mes corrections avant de rédiger quoi que ce soit.`
    : ''

  const frame = [
    `- Public visé : ${brief.audience}`,
    `- Langue : ${brief.lang === 'fr' ? 'français' : 'anglais'} (un module = une langue)`,
    `- Durée cible : ${brief.minutes} minutes`,
    `- Ton : ${brief.tone}`,
    brief.mustCover.trim() &&
      `- Points à absolument couvrir :\n${brief.mustCover
        .trim()
        .split('\n')
        .map((line) => `    · ${line.trim()}`)
        .join('\n')}`,
    brief.sources.trim() && `- Sources fournies : ${brief.sources.trim()}`,
  ]
    .filter(Boolean)
    .join('\n')

  return `Écris une nouvelle formation pour l'atelier SCORM.

SUJET
${brief.subject.trim() || '(à préciser)'}

CADRE
${frame}

FORMAT PÉDAGOGIQUE
Micro-elearning : 3 à 4 boucles « théorie immersive → mini-quiz », 5 questions au maximum sur
tout le module, feedback immédiat, aucun seuil de réussite.
${plan}

CE QUE TU DOIS PRODUIRE
Un seul fichier : src/content/courses/${slug}.json
Rien d'autre — pas de composant, pas de CSS, pas de code. Le player sait déjà rendre ce JSON.

${SCHEMA_DIGEST}

${WRITING_RULES}

AVANT DE CONCLURE
Lance \`npm test\` : le fichier doit passer la validation du schéma et les contrôles avant export.
Si la validation échoue, corrige le JSON et relance, ne modifie ni le schéma ni le player.`
}

export function buildModificationPrompt(course: Course, request: string): string {
  return `Modifie une formation existante de l'atelier SCORM.

FICHIER À MODIFIER
src/content/courses/${course.slug}.json — « ${course.title} », ${course.estimatedMinutes} minutes,
${course.loops.length} boucles, public : ${course.audience}.

BOUCLES ACTUELLES
${course.loops
  .map(
    (loop, i) =>
      `  ${i + 1}. ${loop.title} — ${loop.objective}
     blocs : ${loop.blocks.map((b) => b.type).join(', ')} · questions : ${loop.check.questions.length}`,
  )
  .join('\n')}

DEMANDE
${request.trim() || '(à préciser)'}

RÈGLES
- Ne touche qu'à ce qui est demandé : le reste du module doit rester identique, mot pour mot.
- Le fichier doit continuer à respecter le schéma et les règles structurelles :
  3 à 4 boucles, 5 questions au maximum, un bloc interactif par boucle, pas deux fois la même
  mécanique dans deux boucles consécutives, un seul hero en premier écran, un emoji au maximum par texte.
- Mets à jour le champ "updatedAt" avec la date du jour, au format ISO.

${WRITING_RULES}

AVANT DE CONCLURE
Lance \`npm test\` pour vérifier que la formation reste valide.`
}

/** Consigne courte, pour régénérer uniquement une illustration. */
export function buildVisualPrompt(course: Course, assetName: string, intent: string): string {
  return `Redessine l'illustration ${assetName} de la formation « ${course.title} »
(fichier src/content/courses/${course.slug}.json, clé du même nom dans l'objet "assets").

INTENTION
${intent.trim() || 'Rendre le schéma plus lisible et plus proche du propos de la boucle.'}

CONTRAINTES STRICTES
- SVG pur, écrit inline dans "assets", attribut viewBox obligatoire.
- Aucun <script>, aucune police externe, aucune URL externe, moins de 40 Ko.
- Palette : fond #001624 / #002235, bleu #002C49, textes #eaf1f7 et #a7bacb,
  accent #FF6633 sur des éléments secondaires seulement, vert #35d39a, rouge #ff5f7e.
- Le bleu domine, l'orange n'accentue jamais plus qu'un détail.
- Si l'illustration sert un bloc slider-sim, elle doit exposer #state-low, #state-mid et #state-high.

Lance \`npm test\` ensuite : la validation SVG fait partie des contrôles.`
}
