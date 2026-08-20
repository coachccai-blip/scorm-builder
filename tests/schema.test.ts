import { describe, expect, it } from 'vitest'
import { migrate, parseCourse } from '../src/lib/schema'
import reference from '../src/content/courses/cir-decouverte.json'

// Les tests manipulent volontairement des documents invalides : le type précis n'aide pas ici.
/* eslint-disable @typescript-eslint/no-explicit-any */
const clone = (value: unknown): any => JSON.parse(JSON.stringify(value))

describe('schéma de course.json', () => {
  it('accepte le module de référence', () => {
    const result = parseCourse(reference)
    if (!result.ok) console.error(result.issues)
    expect(result.ok).toBe(true)
  })

  it('refuse moins de trois boucles', () => {
    const course = clone(reference)
    course.loops = course.loops.slice(0, 2)
    expect(parseCourse(course).ok).toBe(false)
  })

  it('refuse plus de cinq questions sur le module', () => {
    const course = clone(reference)
    const question = course.loops[0].check.questions[0]
    course.loops[0].check.questions = [question, { ...question, id: 'x1' }, { ...question, id: 'x2' }]
    course.loops[1].check.questions.push({ ...question, id: 'x3' })
    const result = parseCourse(course)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes('5 au maximum'))).toBe(true)
    }
  })

  it('refuse une boucle sans bloc interactif', () => {
    const course = clone(reference)
    course.loops[2].blocks = course.loops[2].blocks.filter((b: { type: string }) => b.type === 'narrative')
    const result = parseCourse(course)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes('aucun bloc interactif'))).toBe(true)
    }
  })

  it('refuse deux boucles consécutives avec la même mécanique', () => {
    const course = clone(reference)
    // La boucle 3 utilise « hotspots » : on donne la même mécanique à la boucle 4.
    course.loops[3].blocks = [clone(course.loops[2].blocks[1]), ...course.loops[3].blocks.slice(1)]
    const result = parseCourse(course)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes('toutes les deux'))).toBe(true)
    }
  })

  it('refuse une réponse qui sort de la liste des options', () => {
    const course = clone(reference)
    course.loops[0].check.questions[0].answer = 9
    expect(parseCourse(course).ok).toBe(false)
  })

  it('refuse un paragraphe de plus de 90 mots', () => {
    const course = clone(reference)
    const block = course.loops[1].blocks[0]
    if (block.type === 'narrative') block.body[0] = 'mot '.repeat(120).trim()
    expect(parseCourse(course).ok).toBe(false)
  })

  it('refuse un item de tri qui vise une catégorie inexistante', () => {
    const course = clone(reference)
    const block = course.loops[1].blocks[1]
    if (block.type === 'sorting') block.items[0].target = 'inconnue'
    expect(parseCourse(course).ok).toBe(false)
  })

  it('accepte un bloc vidéo', () => {
    const course = clone(reference)
    const result = parseCourse(course)
    expect(result.ok).toBe(true)
    const videos = course.loops.flatMap((l: { blocks: { type: string }[] }) =>
      l.blocks.filter((b) => b.type === 'video'),
    )
    expect(videos.length).toBeGreaterThan(0)
  })

  it('refuse un identifiant de vidéo qui n’en est pas un', () => {
    const course = clone(reference)
    const loop = course.loops.find((l: { blocks: { type: string }[] }) =>
      l.blocks.some((b) => b.type === 'video'),
    )
    loop.blocks.find((b: { type: string }) => b.type === 'video').videoId = 'https://exemple.test/x'
    expect(parseCourse(course).ok).toBe(false)
  })

  it('une vidéo ne tient pas lieu de mécanique interactive', () => {
    const course = clone(reference)
    // On ne garde qu'un texte et une vidéo : la boucle n'a plus de mécanique.
    course.loops[3].blocks = [
      course.loops[2].blocks[0],
      course.loops[3].blocks.find((b: { type: string }) => b.type === 'video'),
    ]
    const result = parseCourse(course)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes('aucun bloc interactif'))).toBe(true)
    }
  })

  it('refuse un viewBox de points cliquables mal formé', () => {
    const course = clone(reference)
    const block = course.loops[2].blocks.find((b: { type: string }) => b.type === 'hotspots')
    block.viewBox = '800x300'
    expect(parseCourse(course).ok).toBe(false)
  })

  it('accepte une question sans question de confiance', () => {
    const course = clone(reference)
    delete course.loops[1].check.questions[0].confidence
    expect(parseCourse(course).ok).toBe(true)
  })

  it('n’exige pas de fil narratif, mais l’accepte', () => {
    const course = clone(reference)
    delete course.narrativeContext
    expect(parseCourse(course).ok).toBe(true)
  })

  it('tolère plusieurs emojis dans un texte : c’est un point de vigilance, pas une erreur', () => {
    const course = clone(reference)
    course.summary.takeaways[0] = 'Deux emojis 🧾 dans la même ligne 📝'
    expect(parseCourse(course).ok).toBe(true)
  })

  it('initialise la narration absente des cours archivés avant son arrivée', () => {
    const legacy = clone(reference)
    delete legacy.audio
    legacy.theme = { palette: 'immersive-dark', accentHue: 'orange' }
    const migrated = migrate(legacy) as { audio: unknown; theme: { mode: string; palette: string } }
    expect(migrated.audio).toEqual({})
    expect(migrated.theme.mode).toBe('light')
    expect(migrated.theme.palette).toBe('clair')
    expect(parseCourse(migrated).ok).toBe(true)
  })

  it('migre un document sans schemaVersion et à l’ancien nom de champ', () => {
    const legacy = clone(reference)
    legacy.modules = legacy.loops
    delete legacy.loops
    delete legacy.schemaVersion
    const migrated = migrate(legacy) as Record<string, unknown>
    expect(migrated.schemaVersion).toBe(1)
    expect(parseCourse(migrated).ok).toBe(true)
  })
})
