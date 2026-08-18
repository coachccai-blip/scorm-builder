import type { Course } from './schema'

/** Illustration représentative d'une formation, pour la vignette de la galerie. */
export function courseThumbnail(course: Course): string | undefined {
  const hero = course.loops[0]?.blocks.find((b) => b.type === 'hero')
  if (hero && hero.type === 'hero' && hero.visual) {
    const found = course.assets[hero.visual.svg]
    if (found) return found
  }
  for (const loop of course.loops) {
    for (const block of loop.blocks) {
      const ref =
        'visual' in block && block.visual
          ? block.visual.svg
          : block.type === 'hotspots'
            ? block.svg
            : block.type === 'slider-sim'
              ? block.svg
              : undefined
      if (ref && course.assets[ref]) return course.assets[ref]
    }
  }
  return undefined
}

export function questionCount(course: Course): number {
  return course.loops.reduce((n, l) => n + l.check.questions.length, 0)
}

export function blockCount(course: Course): number {
  return course.loops.reduce((n, l) => n + l.blocks.length, 0)
}

export function formatDate(iso: string, lang: 'fr' | 'en' = 'fr'): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10)
  return date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
