import { countEmoji, parseCourse, migrate, walkStrings, VIDEO_PROVIDERS, type Course } from './schema'
import { isInlineSvg, validateSvg } from './svg'
import { buildScreens, allQuestions } from '../player/screens'
import { estimateSuspendSize, SUSPEND_LIMIT, SUSPEND_WARN } from '../player/suspend'

export interface Finding {
  level: 'blocking' | 'warning'
  message: string
  where?: string
}

export interface CheckReport {
  course: Course | null
  findings: Finding[]
  blocking: Finding[]
  warnings: Finding[]
  ok: boolean
}

/**
 * Couples couleur / fond réellement employés par le thème clair.
 * Chaque couple porteur de texte est tenu à 4,5:1, chaque élément graphique
 * porteur de sens à 3:1. L'orange de marque #FF6633 n'apparaît pas ici :
 * il est réservé aux aplats décoratifs, précisément parce qu'il ne passe pas
 * le seuil sur blanc — c'est --accent-ink (#C34024) qui porte texte et sens.
 */
const CONTRAST_PAIRS: { label: string; fg: string; bg: string; min: number }[] = [
  { label: 'texte principal sur fond blanc', fg: '#0A2A40', bg: '#FFFFFF', min: 4.5 },
  { label: 'texte principal sur surface', fg: '#0A2A40', bg: '#F4F7FA', min: 4.5 },
  { label: 'texte secondaire sur fond blanc', fg: '#3E5872', bg: '#FFFFFF', min: 4.5 },
  { label: 'texte secondaire sur surface', fg: '#3E5872', bg: '#F4F7FA', min: 4.5 },
  { label: 'texte tertiaire sur fond blanc', fg: '#54708C', bg: '#FFFFFF', min: 4.5 },
  { label: 'texte tertiaire sur surface', fg: '#54708C', bg: '#F4F7FA', min: 4.5 },
  { label: 'accent orange sur fond blanc', fg: '#C34024', bg: '#FFFFFF', min: 4.5 },
  { label: 'accent orange sur surface', fg: '#C34024', bg: '#F4F7FA', min: 4.5 },
  { label: 'texte blanc sur bouton d’action', fg: '#FFFFFF', bg: '#C34024', min: 4.5 },
  { label: 'bleu principal sur fond blanc', fg: '#002C49', bg: '#FFFFFF', min: 4.5 },
  { label: 'vert de validation sur fond blanc', fg: '#0F7A57', bg: '#FFFFFF', min: 4.5 },
  { label: 'rouge de correction sur fond blanc', fg: '#C92A50', bg: '#FFFFFF', min: 4.5 },
]

function luminance(hex: string): number {
  const value = hex.replace('#', '')
  const rgb = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
  const linear = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

export function contrastRatio(fg: string, bg: string): number {
  const a = luminance(fg)
  const b = luminance(bg)
  const [light, dark] = a > b ? [a, b] : [b, a]
  return (light + 0.05) / (dark + 0.05)
}

/** Toutes les références SVG du cours, dans l'ordre de rencontre. */
export function collectSvgRefs(course: Course): { ref: string; where: string }[] {
  const refs: { ref: string; where: string }[] = []
  course.loops.forEach((loop, li) => {
    loop.blocks.forEach((block, bi) => {
      const where = `boucle ${li + 1} · bloc ${bi + 1} (${block.type})`
      if ('visual' in block && block.visual) refs.push({ ref: block.visual.svg, where })
      if (block.type === 'hotspots') refs.push({ ref: block.svg, where })
      if (block.type === 'slider-sim' && block.svg) refs.push({ ref: block.svg, where })
    })
  })
  return refs
}

const EXTERNAL_URL = /(?:https?:)?\/\/[a-z0-9.-]+/i

export function runChecks(raw: unknown, extraAssets: Record<string, string> = {}): CheckReport {
  const findings: Finding[] = []
  const parsed = parseCourse(migrate(raw))

  if (!parsed.ok) {
    parsed.issues.forEach((issue) =>
      findings.push({ level: 'blocking', message: issue.message, where: issue.path }),
    )
    return { course: null, findings, blocking: findings, warnings: [], ok: false }
  }

  const course = parsed.course
  const assets = { ...course.assets, ...extraAssets }

  // --- Bloquant : les SVG référencés existent, sont bien formés et sans script.
  collectSvgRefs(course).forEach(({ ref, where }) => {
    const markup = isInlineSvg(ref) ? ref : assets[ref]
    if (!markup) {
      findings.push({ level: 'blocking', message: `Illustration manquante : ${ref}`, where })
      return
    }
    const check = validateSvg(markup, 'Illustration')
    check.errors.forEach((message) => findings.push({ level: 'blocking', message, where }))
  })

  // --- Bloquant : aucune URL externe dans le JSON (les SVG sont contrôlés à part).
  const { assets: _assets, ...withoutAssets } = course
  const serialized = JSON.stringify(withoutAssets)
  const external = serialized.match(EXTERNAL_URL)
  if (external) {
    findings.push({
      level: 'blocking',
      message: `URL externe trouvée dans le cours (${external[0]}) : un paquet SCORM doit fonctionner en intranet fermé`,
    })
  }

  // --- Bloquant : une vidéo ne peut pointer que vers un domaine de la liste blanche.
  //     C'est la seule ressource externe qu'un paquet a le droit de charger.
  const allowed = new Set<string>(Object.values(VIDEO_PROVIDERS))
  course.loops.forEach((loop, li) => {
    loop.blocks.forEach((block) => {
      if (block.type !== 'video') return
      const host = VIDEO_PROVIDERS[block.provider]
      if (!host || !allowed.has(host)) {
        findings.push({
          level: 'blocking',
          message: `Fournisseur vidéo hors liste blanche : ${block.provider}`,
          where: `boucle ${li + 1}`,
        })
      }
    })
  })

  // --- Signalé sans bloquer.
  CONTRAST_PAIRS.forEach((pair) => {
    const ratio = contrastRatio(pair.fg, pair.bg)
    if (ratio < pair.min) {
      findings.push({
        level: 'warning',
        message: `Contraste insuffisant — ${pair.label} : ${ratio.toFixed(2)}:1 (minimum ${pair.min}:1)`,
      })
    }
  })

  // Un emoji de trop alourdit sans informer — on le signale, on ne bloque pas.
  const emojiSeen = new Set<string>()
  walkStrings({ loops: course.loops, summary: course.summary, objectives: course.objectives }, (text, path) => {
    if (path[path.length - 1] === 'emoji') return
    if (countEmoji(text) <= 1) return
    const where = path.slice(0, 3).join('.')
    if (emojiSeen.has(where)) return
    emojiSeen.add(where)
    findings.push({
      level: 'warning',
      message: `${countEmoji(text)} emojis dans le même texte : un seul par paragraphe ou par ligne`,
      where,
    })
  })

  // Le fil narratif n'est pas obligatoire, mais son absence se remarque.
  if (!course.narrativeContext?.role) {
    findings.push({
      level: 'warning',
      message:
        'Aucun fil narratif : le module gagnerait à donner un rôle au participant dès l’écran d’ouverture (narrativeContext.role)',
    })
  }

  course.loops.forEach((loop, li) => {
    // La vidéo aère un parcours, elle ne l'ouvre ni ne le referme.
    const videos = loop.blocks
      .map((block, index) => ({ block, index }))
      .filter(({ block }) => block.type === 'video')
    if (videos.length > 1) {
      findings.push({
        level: 'warning',
        message: `${videos.length} vidéos dans la même boucle : une seule est recommandée`,
        where: `boucle ${li + 1}`,
      })
    }
    videos.forEach(({ index }) => {
      if (index === 0 || index === loop.blocks.length - 1) {
        findings.push({
          level: 'warning',
          message:
            'Vidéo en première ou dernière position de la boucle : la placer entre deux écrans de contenu',
          where: `boucle ${li + 1}`,
        })
      }
    })

    loop.blocks.forEach((block) => {
      if (block.type === 'hotspots' && block.points.length < 3) {
        findings.push({
          level: 'warning',
          message: `Bloc « points cliquables » avec seulement ${block.points.length} points`,
          where: `boucle ${li + 1}`,
        })
      }
      if (block.type === 'sorting' && block.items.length > 8) {
        findings.push({
          level: 'warning',
          message: `Bloc « tri » avec ${block.items.length} items (8 maximum recommandé)`,
          where: `boucle ${li + 1}`,
        })
      }
    })
  })

  // Longueur des boucles : on signale un déséquilibre net.
  const lengths = course.loops.map((loop) => JSON.stringify(loop).length)
  const average = lengths.reduce((a, b) => a + b, 0) / lengths.length
  lengths.forEach((length, li) => {
    if (length > average * 1.6) {
      findings.push({
        level: 'warning',
        message: `La boucle ${li + 1} est nettement plus longue que les autres (+${Math.round((length / average - 1) * 100)} %)`,
        where: `boucle ${li + 1}`,
      })
    }
  })

  // La narration pré-enregistrée n'est pas embarquée par l'export : le player
  // retombera sur la voix du navigateur, ce qui reste correct mais mérite d'être dit.
  const declaredAudio = Object.values(course.audio).filter(Boolean).length
  if (declaredAudio > 0) {
    findings.push({
      level: 'warning',
      message: `${declaredAudio} fichier(s) audio déclarés : l’export ne les embarque pas, le player lira ces écrans avec la voix du navigateur`,
    })
  }

  const screens = buildScreens(course).length
  const questions = allQuestions(course).length
  const suspend = estimateSuspendSize(screens, questions)
  if (suspend > SUSPEND_LIMIT) {
    findings.push({
      level: 'blocking',
      message: `suspend_data estimé à ${suspend} caractères : au-delà de la limite SCORM de ${SUSPEND_LIMIT}`,
    })
  } else if (suspend > SUSPEND_WARN) {
    findings.push({
      level: 'warning',
      message: `suspend_data estimé à ${suspend} caractères : proche de la limite de ${SUSPEND_LIMIT}`,
    })
  }

  const blocking = findings.filter((f) => f.level === 'blocking')
  const warnings = findings.filter((f) => f.level === 'warning')
  return { course, findings, blocking, warnings, ok: blocking.length === 0 }
}
