import { z } from 'zod'
import { ICON_NAMES } from '../player/icons'

/**
 * Schéma de `course.json` — source unique du typage et de la validation.
 * Le cours généré n'est jamais du code : l'IA ne produit que ce JSON,
 * le player sait rendre n'importe quel document conforme.
 */

export const SCHEMA_VERSION = 1

const nonEmpty = z.string().trim().min(1)

/**
 * Un emoji est compté comme une séquence pictographique complète
 * (les familles, drapeaux et variantes de teinte comptent pour un).
 */
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*/gu

export function countEmoji(text: string): number {
  return (text.match(EMOJI) ?? []).length
}

/** Un emoji, et un seul : il illustre, il ne décore pas. */
const emojiField = z
  .string()
  .trim()
  .refine((s) => countEmoji(s) === 1 && [...s].length <= 8, {
    message: 'Un seul emoji attendu dans ce champ',
  })

/** Icône vectorielle du player, désignée par son nom. */
const iconField = z.enum(ICON_NAMES as [string, ...string[]])

const decor = {
  emoji: emojiField.optional(),
  icon: iconField.optional(),
}

/** Un paragraphe de théorie : 90 mots maximum, c'est ce qui garde le format « micro ». */
const paragraph = nonEmpty.refine((s) => s.split(/\s+/).length <= 90, {
  message: 'Un paragraphe ne peut pas dépasser 90 mots (format micro-elearning)',
})

export const visualSchema = z.object({
  svg: nonEmpty,
  caption: z.string().optional(),
  animate: z.enum(['reveal', 'pulse', 'flow', 'none']).default('reveal'),
})

export const heroBlockSchema = z.object({
  ...decor,
  type: z.literal('hero'),
  title: nonEmpty,
  tagline: nonEmpty,
  figures: z
    .array(z.object({ value: nonEmpty, label: nonEmpty, ...decor }))
    .min(2)
    .max(3),
  visual: visualSchema.optional(),
})

export const narrativeBlockSchema = z.object({
  ...decor,
  type: z.literal('narrative'),
  heading: nonEmpty,
  body: z.array(paragraph).min(1).max(3),
  visual: visualSchema.optional(),
  callout: z.object({ label: nonEmpty, text: nonEmpty, ...decor }).optional(),
})

export const hotspotsBlockSchema = z.object({
  ...decor,
  type: z.literal('hotspots'),
  heading: nonEmpty,
  svg: nonEmpty,
  /**
   * Repère du SVG référencé, au format « minX minY largeur hauteur ».
   * C'est lui qui permet de placer les pastilles en pourcentage quelle que soit
   * la taille réelle de l'illustration. Facultatif pour les cours archivés avant
   * son introduction : le player retombe alors sur le viewBox du fichier lui-même.
   */
  viewBox: z
    .string()
    .regex(/^-?\d+(\.\d+)?( -?\d+(\.\d+)?){3}$/, 'format attendu : « minX minY largeur hauteur »')
    .optional(),
  hint: z.string().default('Touchez les points pour explorer'),
  points: z
    .array(
      z.object({
        x: z.number(),
        y: z.number(),
        label: nonEmpty,
        text: nonEmpty,
        ...decor,
      }),
    )
    .min(3)
    .max(6),
})

export const sliderSimBlockSchema = z.object({
  ...decor,
  type: z.literal('slider-sim'),
  heading: nonEmpty,
  intro: z.string().optional(),
  param: z.object({
    label: nonEmpty,
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    unit: z.string().default(''),
    default: z.number(),
  }),
  stages: z
    .array(
      z.object({
        upTo: z.number(),
        visualState: z.enum(['low', 'mid', 'high']),
        readouts: z.record(z.string()),
        gauge: z.number().min(0).max(100),
      }),
    )
    .min(2)
    .max(4),
  svg: nonEmpty.optional(),
})

export const branchingBlockSchema = z.object({
  ...decor,
  type: z.literal('branching'),
  heading: nonEmpty,
  situation: nonEmpty,
  choices: z
    .array(
      z.object({
        label: nonEmpty,
        outcome: nonEmpty,
        quality: z.enum(['good', 'risky', 'wrong']),
        ...decor,
      }),
    )
    .min(2)
    .max(4),
  debrief: nonEmpty,
})

export const sortingBlockSchema = z.object({
  ...decor,
  type: z.literal('sorting'),
  mode: z.enum(['categories', 'pairs', 'order']),
  heading: nonEmpty,
  instructions: nonEmpty,
  buckets: z.array(z.object({ id: nonEmpty, label: nonEmpty, ...decor })).min(2).max(4),
  items: z
    .array(z.object({ text: nonEmpty, target: nonEmpty, feedback: nonEmpty }))
    .min(4)
    .max(8),
})

/**
 * Vidéo tierce déjà existante, embarquée dans le module.
 * Un parcours 360Learning ne peut pas combiner un SCORM avec d'autres activités :
 * la seule façon que l'apprenant voie tout d'un geste est d'embarquer la vidéo ici.
 * C'est la seule exception à la règle « aucune ressource externe ».
 */
export const VIDEO_PROVIDERS = { youtube: 'www.youtube-nocookie.com' } as const

export const videoBlockSchema = z.object({
  ...decor,
  type: z.literal('video'),
  heading: nonEmpty,
  provider: z.enum(['youtube']),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{6,20}$/, 'identifiant de vidéo invalide'),
  caption: z.string().optional(),
})

export const keypointsBlockSchema = z.object({
  ...decor,
  type: z.literal('keypoints'),
  heading: nonEmpty,
  points: z
    .array(z.union([nonEmpty, z.object({ text: nonEmpty, ...decor })]))
    .min(3)
    .max(4),
})

export const blockSchema = z.discriminatedUnion('type', [
  heroBlockSchema,
  videoBlockSchema,
  narrativeBlockSchema,
  hotspotsBlockSchema,
  sliderSimBlockSchema,
  branchingBlockSchema,
  sortingBlockSchema,
  keypointsBlockSchema,
])

export const questionSchema = z
  .object({
    id: nonEmpty,
    text: nonEmpty,
    options: z.array(nonEmpty).min(2).max(4),
    answer: z.number().int().min(0),
    why: nonEmpty,
    /**
     * Question de confiance posée avant la réponse. Purement déclarative :
     * elle ne compte pas dans les 5 questions du module, ne conditionne ni le
     * score ni la complétion, et ne sert qu'à ajuster le ton du retour.
     */
    confidence: z
      .object({
        enabled: z.boolean().default(true),
        prompt: nonEmpty,
        options: z.array(nonEmpty).length(2),
      })
      .optional(),
  })
  .superRefine((q, ctx) => {
    if (q.answer >= q.options.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['answer'],
        message: `answer=${q.answer} sort de la liste d'options (${q.options.length} options)`,
      })
    }
  })

export const loopSchema = z.object({
  id: nonEmpty,
  title: nonEmpty,
  objective: nonEmpty,
  blocks: z.array(blockSchema).min(1),
  check: z.object({ questions: z.array(questionSchema).max(3) }).default({ questions: [] }),
})

export const courseSchema = z
  .object({
    schemaVersion: z.number().int().positive(),
    id: nonEmpty,
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug en minuscules, mots séparés par des tirets'),
    lang: z.enum(['fr', 'en']),
    title: nonEmpty,
    subtitle: nonEmpty,
    audience: nonEmpty,
    estimatedMinutes: z.number().int().min(3).max(20),
    createdAt: nonEmpty,
    updatedAt: z.string().optional(),
    tags: z.array(nonEmpty).default([]),
    sources: z
      .array(
        z.object({
          type: z.enum(['prompt', 'pptx', 'pdf']),
          filename: z.string().optional(),
          pages: z.number().int().optional(),
          note: z.string().optional(),
        }),
      )
      .default([]),
    objectives: z.array(nonEmpty).min(3).max(5),
    /**
     * Illustrations du module : `assets/svg/xxx.svg` → markup SVG.
     * Les garder dans le document rend chaque `course.json` autonome — un seul
     * fichier à écrire, à versionner, à relire. L'export les ressort en fichiers.
     */
    assets: z.record(nonEmpty).default({}),
    theme: z
      .object({
        palette: z.string().default('clair'),
        mode: z.enum(['light', 'dark']).default('light'),
        accentHue: z.string().default('orange'),
      })
      .default({ palette: 'clair', mode: 'light', accentHue: 'orange' }),

    /**
     * Narration pré-enregistrée, écran par écran : `{ stepKey: chemin | null }`.
     * Une clé absente, une valeur nulle ou un fichier introuvable donnent le même
     * résultat — le player bascule silencieusement sur la voix du navigateur.
     */
    audio: z.record(z.string().nullable()).default({}),

    /**
     * Fil narratif du module : le rôle donné au participant, et la jauge d'enjeu
     * qui matérialise sa progression. Facultatif au schéma, recommandé à la relecture.
     */
    narrativeContext: z
      .object({
        role: nonEmpty,
        mascot: z
          .object({ enabled: z.boolean().default(false), svg: z.string().optional(), name: z.string().optional() })
          .optional(),
        stakeGauge: z
          .object({
            label: nonEmpty,
            startValue: z.number().min(0).max(100).default(0),
            maxValue: z.number().min(1).max(100).default(100),
          })
          .optional(),
      })
      .optional(),
    loops: z.array(loopSchema).min(3).max(4),
    summary: z.object({
      takeaways: z.array(nonEmpty).min(3).max(5),
      nextSteps: nonEmpty,
      /**
       * Portrait du style de décision, calculé par le player à partir des choix
       * réellement faits dans les blocs `branching`. Jamais un score, jamais un jugement.
       */
      decisionProfile: z
        .object({
          enabled: z.boolean().default(true),
          tone: z.string().optional(),
        })
        .optional(),
    }),
  })
  .superRefine((course, ctx) => {
    // ≤ 5 questions sur tout le module — le quiz ancre, il ne sanctionne pas.
    const total = course.loops.reduce((n, l) => n + l.check.questions.length, 0)
    if (total > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['loops'],
        message: `${total} questions au total : le module en autorise 5 au maximum`,
      })
    }

    const interactive = new Set(['hotspots', 'slider-sim', 'branching', 'sorting', 'keypoints'])
    const mechanics: (string | null)[] = []

    course.loops.forEach((loop, i) => {
      const found = loop.blocks.find((b) => interactive.has(b.type))
      if (!found) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['loops', i, 'blocks'],
          message: `La boucle « ${loop.title} » n'a aucun bloc interactif`,
        })
      }
      const main = loop.blocks.find((b) =>
        ['hotspots', 'slider-sim', 'branching', 'sorting'].includes(b.type),
      )
      mechanics.push(main?.type ?? null)
    })

    // Deux boucles consécutives n'utilisent pas la même mécanique.
    for (let i = 1; i < mechanics.length; i++) {
      if (mechanics[i] && mechanics[i] === mechanics[i - 1]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['loops', i],
          message: `Les boucles ${i} et ${i + 1} utilisent toutes les deux « ${mechanics[i]} »`,
        })
      }
    }

    // Un item de tri doit viser une catégorie qui existe.
    course.loops.forEach((loop, li) => {
      loop.blocks.forEach((block, bi) => {
        if (block.type !== 'sorting') return
        const ids = new Set(block.buckets.map((b) => b.id))
        block.items.forEach((item, ii) => {
          if (!ids.has(item.target)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['loops', li, 'blocks', bi, 'items', ii, 'target'],
              message: `« ${item.target} » ne correspond à aucune catégorie déclarée`,
            })
          }
        })
      })
    })

    // Un seul hero, et il ouvre le module.
    const heroes: { li: number; bi: number }[] = []
    course.loops.forEach((l, li) =>
      l.blocks.forEach((b, bi) => {
        if (b.type === 'hero') heroes.push({ li, bi })
      }),
    )
    if (heroes.length > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['loops'],
        message: `${heroes.length} blocs « hero » : le module n'en accepte qu'un seul`,
      })
    }
    if (heroes.length === 1 && (heroes[0].li !== 0 || heroes[0].bi !== 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['loops'],
        message: 'Le bloc « hero » doit être le tout premier écran du module',
      })
    }

    // Identifiants de questions uniques — ils servent de clés cmi.interactions.
    const qids: string[] = course.loops.flatMap((l) => l.check.questions.map((q) => q.id))
    const dupes = qids.filter((id, i) => qids.indexOf(id) !== i)
    if (dupes.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['loops'],
        message: `Identifiants de question en double : ${[...new Set(dupes)].join(', ')}`,
      })
    }
  })

export type Course = z.infer<typeof courseSchema>
export type Loop = z.infer<typeof loopSchema>
export type Block = z.infer<typeof blockSchema>
export type Question = z.infer<typeof questionSchema>
export type Visual = z.infer<typeof visualSchema>
export type BlockType = Block['type']

export const BLOCK_LABELS: Record<BlockType, string> = {
  hero: 'Écran d’ouverture',
  narrative: 'Théorie',
  hotspots: 'Points cliquables',
  'slider-sim': 'Simulateur',
  branching: 'Étude de cas',
  sorting: 'Tri / association',
  keypoints: 'Points clés',
  video: 'Vidéo',
}

/** Parcourt tous les textes d'un document, chemin compris. Sert aux contrôles. */
export function walkStrings(
  value: unknown,
  visit: (text: string, path: (string | number)[]) => void,
  path: (string | number)[] = [],
) {
  if (typeof value === 'string') {
    visit(value, path)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkStrings(item, visit, [...path, i]))
    return
  }
  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => walkStrings(item, visit, [...path, key]))
  }
}

export type ParseResult =
  | { ok: true; course: Course }
  | { ok: false; issues: { path: string; message: string }[] }

export function parseCourse(input: unknown): ParseResult {
  const result = courseSchema.safeParse(input)
  if (result.success) return { ok: true, course: result.data }
  return {
    ok: false,
    issues: result.error.issues.map((i) => ({
      path: i.path.join('.') || '(racine)',
      message: i.message,
    })),
  }
}

/**
 * Migration de schéma appelée au chargement de chaque cours archivé.
 * Chaque palier reste ici, pour toujours : un cours écrit en v1 doit
 * pouvoir s'ouvrir dans dix versions du player.
 */
export function migrate(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw
  const doc = { ...(raw as Record<string, unknown>) }
  if (typeof doc.schemaVersion !== 'number') doc.schemaVersion = SCHEMA_VERSION
  // v0 → v1 : `modules` a été renommé `loops` avant le gel du schéma.
  if (doc.loops === undefined && Array.isArray(doc.modules)) {
    doc.loops = doc.modules
    delete doc.modules
  }
  // La narration est arrivée après les premiers cours : sans cette valeur par
  // défaut, un cours archivé plus tôt refuserait de s'ouvrir.
  if (doc.audio === undefined || doc.audio === null) doc.audio = {}
  // Le thème est passé au clair : les cours écrits avant n'ont pas de `mode`.
  if (doc.theme && typeof doc.theme === 'object') {
    const theme = doc.theme as Record<string, unknown>
    if (theme.mode === undefined) theme.mode = 'light'
    if (theme.palette === 'immersive-dark' || theme.palette === 'leyton-immersive') {
      theme.palette = 'clair'
    }
  }
  return doc
}
