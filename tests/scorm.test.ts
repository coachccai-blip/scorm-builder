import { describe, expect, it } from 'vitest'
import reference from '../src/content/courses/cir-decouverte.json'
import { courseSchema } from '../src/lib/schema'
import { buildManifest, buildIndexHtml } from '../src/lib/manifest'
import { runChecks } from '../src/lib/checks'
import { externalizeSvgs } from '../src/lib/package'
import {
  decodeSuspend,
  encodeSuspend,
  estimateSuspendSize,
  SUSPEND_LIMIT,
} from '../src/player/suspend'
import { allQuestions, buildScreens, computeScore, isComplete } from '../src/player/screens'

const course = courseSchema.parse(reference)

describe('suspend_data', () => {
  it('fait un aller-retour exact', () => {
    const state = {
      seen: [true, false, true, true, false, true, true, true, false],
      answers: [2, null, 0, 3, null],
      current: 6,
    }
    const encoded = encodeSuspend(state)
    const decoded = decodeSuspend(encoded, state.seen.length, state.answers.length)
    expect(decoded).toEqual(state)
  })

  it('reste sous la limite de 4 096 caractères pour un très gros module', () => {
    expect(estimateSuspendSize(400, 5)).toBeLessThan(SUSPEND_LIMIT)
  })

  it('reste très en dessous de la limite pour le module de référence', () => {
    const screens = buildScreens(course).length
    const questions = allQuestions(course).length
    expect(estimateSuspendSize(screens, questions)).toBeLessThan(80)
  })

  it('repart de zéro sur une valeur illisible', () => {
    const decoded = decodeSuspend('n’importe quoi', 5, 2)
    expect(decoded.current).toBe(0)
    expect(decoded.seen.every((s) => s === false)).toBe(true)
    expect(decoded.answers).toEqual([null, null])
  })

  it('ignore un écran courant hors bornes', () => {
    const encoded = encodeSuspend({ seen: [true, true], answers: [], current: 1 })
    expect(decodeSuspend(encoded, 1, 0).current).toBe(0)
  })
})

describe('complétion et score', () => {
  const screens = buildScreens(course)
  const questions = allQuestions(course)

  it('n’est pas complet tant qu’un écran n’a pas été vu', () => {
    const seen = new Array(screens.length).fill(true)
    seen[3] = false
    expect(isComplete(seen, questions.map((q) => q.answer))).toBe(false)
  })

  it('n’est pas complet tant qu’une question est sans réponse', () => {
    const answers: (number | null)[] = questions.map((q) => q.answer)
    answers[1] = null
    expect(isComplete(new Array(screens.length).fill(true), answers)).toBe(false)
  })

  it('devient complet quand tout est vu et répondu', () => {
    expect(
      isComplete(new Array(screens.length).fill(true), questions.map((q) => q.answer)),
    ).toBe(true)
  })

  it('calcule un score sur 100', () => {
    expect(computeScore(questions, questions.map((q) => q.answer))).toBe(100)
    const half = questions.map((q, i) => (i % 2 === 0 ? q.answer : (q.answer + 1) % q.options.length))
    expect(computeScore(questions, half)).toBe(60)
  })
})

describe('paquet SCORM 1.2', () => {
  const { course: exported, assets } = externalizeSvgs(course)
  const files = [
    'index.html',
    'player/player.js',
    'player/player.css',
    'course.json',
    ...Object.keys(assets),
  ]
  const manifest = buildManifest(exported, files)

  it('déclare la version 1.2 et un seul SCO', () => {
    expect(manifest).toContain('<schemaversion>1.2</schemaversion>')
    expect(manifest.match(/adlcp:scormtype="sco"/g)).toHaveLength(1)
    expect(manifest).toContain('href="index.html"')
  })

  it('ne déclare aucun masteryscore : il n’y a pas de seuil', () => {
    expect(manifest).not.toContain('masteryscore')
  })

  it('déclare tous les fichiers fournis', () => {
    files.forEach((file) => expect(manifest).toContain(`<file href="${file}"/>`))
  })

  it('est un XML bien formé', () => {
    const doc = new DOMParser().parseFromString(manifest, 'application/xml')
    expect(doc.querySelector('parsererror')).toBeNull()
  })

  it('échappe les caractères spéciaux du titre', () => {
    const risky = { ...exported, title: 'R&D <urgent> "2026"' }
    const xml = buildManifest(risky, ['index.html'])
    expect(xml).toContain('R&amp;D &lt;urgent&gt;')
    expect(new DOMParser().parseFromString(xml, 'application/xml').querySelector('parsererror')).toBeNull()
  })

  it('produit une coquille HTML sans aucune ressource externe', () => {
    const html = buildIndexHtml(exported)
    expect(html).not.toMatch(/https?:\/\//)
    expect(html).toContain('player/player.js')
  })

  it('sort les illustrations du JSON vers des fichiers d’assets', () => {
    expect(Object.keys(assets).length).toBeGreaterThan(0)
    Object.keys(assets).forEach((name) => expect(name).toMatch(/^assets\/svg\/.+\.svg$/))
  })
})

describe('contrôles avant export', () => {
  it('laisse passer le module de référence, sans aucun point bloquant', () => {
    const report = runChecks(course)
    if (!report.ok) console.error(report.blocking)
    expect(report.ok).toBe(true)
  })

  it('ne signale aucun problème de contraste sur le thème clair', () => {
    const report = runChecks(course)
    expect(report.warnings.filter((w) => w.message.includes('Contraste'))).toHaveLength(0)
  })

  it('bloque sur une illustration manquante', () => {
    const broken = JSON.parse(JSON.stringify(course))
    delete broken.assets['assets/svg/cir-process.svg']
    const report = runChecks(broken)
    expect(report.ok).toBe(false)
    expect(report.blocking.some((f) => f.message.includes('Illustration manquante'))).toBe(true)
  })

  it('bloque sur un SVG contenant un script', () => {
    const broken = JSON.parse(JSON.stringify(course))
    broken.assets['assets/svg/cir-process.svg'] =
      '<svg viewBox="0 0 10 10" xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    const report = runChecks(broken)
    expect(report.ok).toBe(false)
    expect(report.blocking.some((f) => f.message.includes('non autorisée'))).toBe(true)
  })

  it('bloque sur un SVG sans viewBox', () => {
    const broken = JSON.parse(JSON.stringify(course))
    broken.assets['assets/svg/cir-process.svg'] =
      '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'
    expect(runChecks(broken).blocking.some((f) => f.message.includes('viewBox'))).toBe(true)
  })

  it('signale une vidéo en première ou dernière position d’une boucle', () => {
    const modified = JSON.parse(JSON.stringify(course))
    const loop = modified.loops[3]
    const video = loop.blocks.find((b: { type: string }) => b.type === 'video')
    loop.blocks = [video, ...loop.blocks.filter((b: { type: string }) => b.type !== 'video')]
    const report = runChecks(modified)
    // La position se signale, elle ne bloque pas l'export.
    expect(report.ok).toBe(true)
    expect(report.warnings.some((w) => w.message.includes('première ou dernière'))).toBe(true)
  })

  it('signale deux vidéos dans la même boucle', () => {
    const modified = JSON.parse(JSON.stringify(course))
    const loop = modified.loops[3]
    const video = loop.blocks.find((b: { type: string }) => b.type === 'video')
    loop.blocks.splice(2, 0, JSON.parse(JSON.stringify(video)))
    const report = runChecks(modified)
    expect(report.warnings.some((w) => w.message.includes('vidéos dans la même boucle'))).toBe(true)
  })

  it('signale un emoji de trop sans bloquer', () => {
    const modified = JSON.parse(JSON.stringify(course))
    modified.summary.takeaways[0] = 'Trop 🧾 d’emojis 📝 ici 🎯'
    const report = runChecks(modified)
    expect(report.ok).toBe(true)
    expect(report.warnings.some((w) => w.message.includes('emojis dans le même texte'))).toBe(true)
  })

  it('signale l’absence de fil narratif sans bloquer', () => {
    const modified = JSON.parse(JSON.stringify(course))
    delete modified.narrativeContext
    const report = runChecks(modified)
    expect(report.ok).toBe(true)
    expect(report.warnings.some((w) => w.message.includes('fil narratif'))).toBe(true)
  })

  it('signale une narration déclarée que l’export n’embarque pas', () => {
    const modified = JSON.parse(JSON.stringify(course))
    modified.audio = { hero: 'assets/audio/hero.mp3' }
    const report = runChecks(modified)
    expect(report.ok).toBe(true)
    expect(report.warnings.some((w) => w.message.includes('fichier(s) audio'))).toBe(true)
  })

  it('bloque sur une URL externe dans le contenu', () => {
    const broken = JSON.parse(JSON.stringify(course))
    broken.summary.nextSteps = 'Voir https://exemple.test/guide pour la suite.'
    const report = runChecks(broken)
    expect(report.ok).toBe(false)
    expect(report.blocking.some((f) => f.message.includes('URL externe'))).toBe(true)
  })
})
