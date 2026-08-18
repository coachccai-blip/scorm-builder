import { expect, test } from '@playwright/test'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import JSZip from 'jszip'

/**
 * Le paquet réellement produit par l'application est ouvert et inspecté ici.
 * C'est le seul test qui vérifie le livrable lui-même, tel qu'il sera importé dans le LMS.
 */
test('le paquet SCORM produit est complet et cohérent', async ({ page }) => {
  test.slow()
  await page.goto('#/f/cir-decouverte?onglet=controles')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter le SCORM' }).last().click(),
  ])

  const path = await download.path()
  const zip = await JSZip.loadAsync(await readFile(path!))
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir)

  // --- arborescence attendue
  expect(names).toContain('imsmanifest.xml')
  expect(names).toContain('index.html')
  expect(names).toContain('course.json')
  expect(names).toContain('player/player.js')
  expect(names).toContain('player/player.css')
  expect(names).toContain('fonts/montserrat-latin.woff2')
  expect(names.filter((n) => n.startsWith('assets/svg/')).length).toBeGreaterThan(0)

  // --- aucun résidu système
  expect(names.some((n) => n.includes('__MACOSX') || n.endsWith('.DS_Store'))).toBe(false)
  // --- manifeste à la racine
  expect(names.some((n) => n.endsWith('imsmanifest.xml') && n !== 'imsmanifest.xml')).toBe(false)

  const manifest = await zip.file('imsmanifest.xml')!.async('string')
  expect(manifest).toContain('<schemaversion>1.2</schemaversion>')
  expect(manifest).toContain('adlcp:scormtype="sco"')
  expect(manifest).not.toContain('masteryscore')

  // --- fichiers déclarés == fichiers présents
  const declared = [...manifest.matchAll(/<file href="([^"]+)"\/>/g)].map((m) => m[1])
  const present = names.filter((n) => n !== 'imsmanifest.xml').sort()
  expect(declared.slice().sort()).toEqual(present)

  // --- aucune ressource externe dans le HTML, le CSS ou le JSON
  for (const name of ['index.html', 'player/player.css', 'course.json', 'course.js']) {
    const content = await zip.file(name)!.async('string')
    expect(content, `${name} contient une URL externe`).not.toMatch(/https?:\/\/(?!www\.w3\.org)/)
  }

  // --- le cours embarqué est bien celui de la galerie, sans ses illustrations inline
  const course = JSON.parse(await zip.file('course.json')!.async('string'))
  expect(course.slug).toBe('cir-decouverte')
  expect(course.assets).toBeUndefined()
  expect(course.loops).toHaveLength(4)
})

test('le paquet, une fois décompressé, s’ouvre et se joue tel quel', async ({ page }) => {
  test.slow()
  await page.goto('#/f/cir-decouverte?onglet=controles')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter le SCORM' }).last().click(),
  ])

  const zip = await JSZip.loadAsync(await readFile((await download.path())!))
  const root = await mkdtemp(join(tmpdir(), 'scorm-'))
  for (const [name, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue
    const target = join(root, name)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, Buffer.from(await entry.async('arraybuffer')))
  }

  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  // Ouverture directe du fichier, sans LMS : le wrapper doit basculer en mode sans suivi.
  await page.goto(`file://${join(root, 'index.html')}`)
  const player = page.locator('.lp-root')
  await expect(player).toBeVisible()
  await expect(page.locator('.lp-h')).toContainText('Le CIR en 8 minutes')
  await expect(page.locator('.lp-figure')).toHaveCount(3)
  await expect(page.locator('.lp-status')).toContainText('sans suivi')

  // La navigation fonctionne hors LMS...
  await page.locator('.lp-foot .lp-btn-primary').click()
  await expect(page.locator('.lp-counter')).toHaveText('2 / 16')

  // ...et l'illustration du deuxième écran est bien chargée depuis assets/svg/.
  await expect(page.locator('.lp-visual svg').first()).toBeVisible()

  expect(errors, `erreurs JavaScript : ${errors.join(' | ')}`).toHaveLength(0)
})

test('la reprise repositionne le module exactement où il s’était arrêté', async ({ page }) => {
  test.slow()
  await page.goto('#/f/cir-decouverte?onglet=controles')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter le SCORM' }).last().click(),
  ])
  const zip = await JSZip.loadAsync(await readFile((await download.path())!))
  const root = await mkdtemp(join(tmpdir(), 'scorm-resume-'))
  for (const [name, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue
    const target = join(root, name)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, Buffer.from(await entry.async('arraybuffer')))
  }

  // Une API SCORM minimale, pré-remplie comme le ferait un LMS à la reprise :
  // les six premiers écrans vus, la première question répondue, position à l'écran 6.
  await page.addInitScript(() => {
    const data: Record<string, string> = {
      'cmi.core.lesson_status': 'incomplete',
      'cmi.suspend_data': 'v1.3f.1----.5',
      'cmi.core.lesson_location': 'l1-b0',
    }
    ;(window as unknown as { API: unknown }).API = {
      LMSInitialize: () => 'true',
      LMSFinish: () => 'true',
      LMSGetValue: (key: string) => data[key] ?? '',
      LMSSetValue: (key: string, value: string) => {
        data[key] = value
        ;(window as unknown as { __CMI: unknown }).__CMI = data
        return 'true'
      },
      LMSCommit: () => 'true',
      LMSGetLastError: () => '0',
      LMSGetErrorString: () => 'No error',
      LMSGetDiagnostic: () => '',
    }
  })

  await page.goto(`file://${join(root, 'index.html')}`)
  await expect(page.locator('.lp-root')).toBeVisible()

  // Le module reprend à l'écran enregistré, pas au début.
  await expect(page.locator('.lp-counter')).toHaveText('6 / 16')
  await expect(page.locator('.lp-status')).toContainText('Suivi LMS actif')

  // Et il continue de rendre compte au LMS.
  const cmi = await page.evaluate(() => (window as unknown as { __CMI: Record<string, string> }).__CMI)
  // Sixième écran du module : deuxième bloc de la deuxième séquence.
  expect(cmi['cmi.core.lesson_location']).toBe('l2-b1')
  expect(cmi['cmi.core.exit']).toBe('suspend')
})
