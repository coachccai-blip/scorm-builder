import { BLOCK_LABELS, type Course } from './schema'
import { allQuestions, buildScreens } from '../player/screens'

/**
 * Livrables produits à côté du paquet SCORM :
 *  - un prompt prêt à coller dans un générateur d'images, pour la vignette du catalogue ;
 *  - un synopsis, pour la fiche de la formation dans le LMS.
 * Les deux sont dérivés du `course.json` : ils ne peuvent pas se désynchroniser du cours.
 */

const MECHANIC_HINT: Record<string, string> = {
  hotspots: 'schéma à explorer',
  'slider-sim': 'simulateur à curseur',
  branching: 'étude de cas à embranchements',
  sorting: 'tri à réaliser',
  keypoints: 'récapitulatif',
  narrative: 'théorie',
  hero: 'ouverture',
}

function mainMechanic(course: Course, loopIndex: number): string {
  const block = course.loops[loopIndex].blocks.find((b) =>
    ['hotspots', 'slider-sim', 'branching', 'sorting'].includes(b.type),
  )
  return block ? MECHANIC_HINT[block.type] : MECHANIC_HINT.keypoints
}

/** Les notions concrètes du cours, pour ancrer la vignette dans le sujet réel. */
function motifs(course: Course): string[] {
  return course.loops.map((loop) => loop.title.toLowerCase()).slice(0, 4)
}

export function buildThumbnailPrompt(course: Course): string {
  const fr = course.lang === 'fr'
  const figures = course.loops[0].blocks.find((b) => b.type === 'hero')
  const keyFigure =
    figures && figures.type === 'hero' ? figures.figures[0] : { value: '', label: '' }

  if (fr) {
    return `Illustration éditoriale abstraite pour la vignette d’un module de e-learning d’entreprise.

SUJET
« ${course.title} » — ${course.subtitle}
Le module traite de : ${motifs(course).join(' ; ')}.
Idée à faire passer en un coup d’œil : ${course.objectives[0].toLowerCase()}.
${keyFigure.value ? `Chiffre marquant du module : ${keyFigure.value} — ${keyFigure.label}.` : ''}

STYLE
Illustration vectorielle géométrique, épurée, éditoriale — pas de photo, pas de rendu 3D,
pas de personnage réaliste. Formes simples, larges aplats, quelques traits fins.
Ambiance claire et aérée, fond blanc ou blanc cassé, profondeur donnée par des aplats bleus très doux.
Registre : sérieux, moderne, professionnel. Aucun effet « intelligence artificielle »,
aucun néon, aucun circuit imprimé, aucun cerveau stylisé.

COULEURS (à respecter strictement)
Fond blanc #FFFFFF à #F4F7FA. Bleu principal #002C49 dominant.
Orange #C34024 en accent seulement, sur 10 % de la surface au maximum,
pour souligner un élément secondaire — jamais comme couleur dominante.
Traits et textes foncés #0A2A40 et #3E5872, pour rester lisibles sur clair.

CADRAGE
Format 16:9, composition horizontale, sujet décentré vers la gauche,
zone calme à droite pour laisser respirer un titre ajouté plus tard.
Marges généreuses, aucun élément coupé par les bords.

À ÉVITER
Aucun texte, aucun mot, aucun chiffre écrit dans l’image.
Pas de logo, pas de filigrane, pas d’icône de type « clipart ».
Pas de dégradé arc-en-ciel, pas de violet, pas de rose.`
  }

  return `Abstract editorial illustration for the thumbnail of a corporate e-learning module.

SUBJECT
"${course.title}" — ${course.subtitle}
The module covers: ${motifs(course).join('; ')}.
The idea to convey at a glance: ${course.objectives[0].toLowerCase()}.
${keyFigure.value ? `Headline figure: ${keyFigure.value} — ${keyFigure.label}.` : ''}

STYLE
Geometric vector illustration, clean, editorial — no photography, no 3D render,
no realistic characters. Simple shapes, broad flat areas, a few fine lines.
Light, airy mood on a white background; depth from very soft blue washes.
Tone: serious, modern, professional. No "AI" clichés, no neon,
no circuit boards, no stylised brains.

COLOURS (strict)
White background #FFFFFF to #F4F7FA. Main blue #002C49 dominant.
Orange #C34024 as an accent only, at most 10% of the surface, highlighting a
secondary element — never the dominant colour.
Dark strokes and text tones #0A2A40 and #3E5872, so they stay legible on light.

FRAMING
16:9, horizontal composition, subject offset to the left,
quiet area on the right so a title can be added later.
Generous margins, nothing cropped by the edges.

AVOID
No text, no words, no written numbers inside the image.
No logo, no watermark, no clipart-style icons.
No rainbow gradients, no purple, no pink.`
}

export function buildSynopsis(course: Course): string {
  const fr = course.lang === 'fr'
  const questions = allQuestions(course).length
  const screens = buildScreens(course).length
  const date = course.createdAt.slice(0, 10)

  const blockLine = (loopIndex: number) =>
    course.loops[loopIndex].blocks.map((b) => BLOCK_LABELS[b.type]).join(' → ')

  if (fr) {
    return `# ${course.title}

*${course.subtitle}*

**Public** : ${course.audience} · **Durée estimée** : ${course.estimatedMinutes} minutes ·
**Langue** : français · **Écrans** : ${screens} · **Questions** : ${questions} ·
**Créé le** : ${date}

## En une phrase

${course.summary.takeaways[0]}

## À qui s’adresse ce module

Ce module s’adresse à un ${course.audience}. Il ne suppose aucune connaissance préalable
du sujet : chaque terme technique est défini à sa première apparition. Il se suit d’une
traite, en ${course.estimatedMinutes} minutes, et se termine sans note bloquante — le quiz
sert à ancrer les notions, pas à sanctionner.

## Objectifs pédagogiques

À la fin de ce module, l’apprenant sera capable de :

${course.objectives.map((o) => `- ${o}`).join('\n')}

## Déroulé

${course.loops
  .map(
    (loop, i) => `### ${i + 1}. ${loop.title}

${loop.objective}.

*Mécanique : ${mainMechanic(course, i)} · Écrans : ${blockLine(i)} · Questions : ${loop.check.questions.length}*`,
  )
  .join('\n\n')}

## Ce qu’il faut retenir

${course.summary.takeaways.map((t) => `- ${t}`).join('\n')}

## Et après

${course.summary.nextSteps}

---

*Module au format SCORM 1.2, sans seuil de réussite. Statut \`completed\` transmis au LMS
lorsque tous les écrans ont été vus et toutes les questions répondues. Reprise exacte
en cours de route.*
`
  }

  return `# ${course.title}

*${course.subtitle}*

**Audience**: ${course.audience} · **Estimated duration**: ${course.estimatedMinutes} minutes ·
**Language**: English · **Screens**: ${screens} · **Questions**: ${questions} ·
**Created**: ${date}

## In one sentence

${course.summary.takeaways[0]}

## Who it is for

This module is written for a ${course.audience}. It assumes no prior knowledge of the
subject: every technical term is defined the first time it appears. It runs in one sitting,
in ${course.estimatedMinutes} minutes, and ends without a pass mark — the quiz is there to
anchor the ideas, not to grade.

## Learning objectives

By the end of this module, the learner will be able to:

${course.objectives.map((o) => `- ${o}`).join('\n')}

## Outline

${course.loops
  .map(
    (loop, i) => `### ${i + 1}. ${loop.title}

${loop.objective}.

*Mechanic: ${mainMechanic(course, i)} · Screens: ${blockLine(i)} · Questions: ${loop.check.questions.length}*`,
  )
  .join('\n\n')}

## Key takeaways

${course.summary.takeaways.map((t) => `- ${t}`).join('\n')}

## What next

${course.summary.nextSteps}

---

*SCORM 1.2 package, no mastery score. \`completed\` is reported to the LMS once every screen
has been seen and every question answered. Exact resume mid-course.*
`
}

/** Résumé court, pour la fiche catalogue du LMS (une seule phrase de pitch). */
export function buildShortPitch(course: Course): string {
  const fr = course.lang === 'fr'
  return fr
    ? `${course.title} — ${course.subtitle}. ${course.estimatedMinutes} minutes, ${course.loops.length} séquences, ${allQuestions(course).length} questions. Pour ${course.audience}.`
    : `${course.title} — ${course.subtitle}. ${course.estimatedMinutes} minutes, ${course.loops.length} sequences, ${allQuestions(course).length} questions. For ${course.audience}.`
}
