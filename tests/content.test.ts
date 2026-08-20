import { describe, expect, it } from 'vitest'
import { parseCourse, migrate } from '../src/lib/schema'
import { runChecks } from '../src/lib/checks'
import { buildSynopsis, buildThumbnailPrompt } from '../src/lib/deliverables'

/**
 * Toutes les formations versionnées dans le dépôt sont vérifiées ici.
 * Ajouter un fichier dans src/content/courses/ ajoute automatiquement son cas de test.
 */
const files = import.meta.glob<{ default: unknown }>('../src/content/courses/*.json', {
  eager: true,
})

const entries = Object.entries(files)

describe('formations du dépôt', () => {
  it('il y en a au moins une', () => {
    expect(entries.length).toBeGreaterThan(0)
  })

  entries.forEach(([path, module]) => {
    const name = path.split('/').pop()

    it(`${name} respecte le schéma`, () => {
      const result = parseCourse(migrate(module.default))
      if (!result.ok) console.error(name, result.issues)
      expect(result.ok).toBe(true)
    })

    it(`${name} passe les contrôles avant export`, () => {
      const report = runChecks(migrate(module.default))
      if (!report.ok) console.error(name, report.blocking)
      expect(report.blocking).toHaveLength(0)
    })

    it(`${name} produit un synopsis et un prompt de vignette`, () => {
      const result = parseCourse(migrate(module.default))
      expect(result.ok).toBe(true)
      if (!result.ok) return
      const synopsis = buildSynopsis(result.course)
      expect(synopsis).toContain(result.course.title)
      expect(synopsis).toContain(result.course.summary.nextSteps)
      const prompt = buildThumbnailPrompt(result.course)
      // Le prompt impose la palette du thème clair.
      expect(prompt).toContain('#C34024')
      expect(prompt).toContain('#002C49')
      expect(prompt).not.toContain('#FF6633')
      expect(prompt).toContain(result.course.title)
      // La consigne interdit explicitement le texte dans l'image.
      expect(prompt.toLowerCase()).toMatch(/aucun texte|no text/)
    })

    it(`${name} a un slug cohérent avec son nom de fichier`, () => {
      const result = parseCourse(migrate(module.default))
      expect(result.ok).toBe(true)
      if (result.ok) expect(`${result.course.slug}.json`).toBe(name)
    })
  })
})
