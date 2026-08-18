import JSZip from 'jszip'
import type { Course } from './schema'
import { buildIndexHtml, buildManifest } from './manifest'
import { runChecks, type CheckReport } from './checks'
import { assetNameFor, isInlineSvg } from './svg'

const BASE = import.meta.env.BASE_URL

async function fetchText(path: string): Promise<string> {
  const response = await fetch(`${BASE}${path}`, { cache: 'no-store' })
  if (!response.ok) throw new Error(`Ressource introuvable : ${path}`)
  return response.text()
}

async function fetchBinary(path: string): Promise<ArrayBuffer> {
  const response = await fetch(`${BASE}${path}`, { cache: 'no-store' })
  if (!response.ok) throw new Error(`Ressource introuvable : ${path}`)
  return response.arrayBuffer()
}

/**
 * Extrait les illustrations inline du cours vers des fichiers `assets/svg/*.svg`
 * et renvoie une copie du cours dont les références pointent vers ces fichiers.
 * Le JSON archivé reste autonome ; le paquet, lui, respecte l'arborescence du brief.
 */
export function externalizeSvgs(course: Course): {
  course: Course
  assets: Record<string, string>
} {
  const copy: Course = JSON.parse(JSON.stringify(course))
  const assets: Record<string, string> = { ...copy.assets }
  let counter = 0

  const take = (ref: string, loopId: string): string => {
    if (!isInlineSvg(ref)) return ref
    const name = assetNameFor(loopId, counter++)
    assets[name] = ref.trim()
    return name
  }

  copy.loops.forEach((loop) => {
    loop.blocks.forEach((block) => {
      if ('visual' in block && block.visual) block.visual.svg = take(block.visual.svg, loop.id)
      if (block.type === 'hotspots') block.svg = take(block.svg, loop.id)
      if (block.type === 'slider-sim' && block.svg) block.svg = take(block.svg, loop.id)
    })
  })

  return { course: copy, assets }
}

export interface BuildResult {
  blob: Blob
  filename: string
  files: string[]
  report: CheckReport
}

/**
 * Produit `<slug>-scorm12.zip`.
 * Le zip n'est jamais la référence : il est reconstruit depuis le JSON,
 * avec le player courant, à chaque demande.
 */
export async function buildScormPackage(source: Course): Promise<BuildResult> {
  const report = runChecks(source)
  if (!report.ok || !report.course) {
    throw Object.assign(new Error('Contrôles bloquants : le paquet n’a pas été produit'), { report })
  }

  const { course, assets } = externalizeSvgs(report.course)
  // Les illustrations sortent du JSON archivé : le paquet les porte en fichiers.
  delete (course as { assets?: unknown }).assets
  const zip = new JSZip()
  const files: string[] = []

  const add = (path: string, content: string | ArrayBuffer) => {
    zip.file(path, content)
    files.push(path)
  }

  const [playerJs, playerCss, latin, latinExt, license] = await Promise.all([
    fetchText('player/player.js'),
    fetchText('player/player.css'),
    fetchBinary('fonts/montserrat-latin.woff2'),
    fetchBinary('fonts/montserrat-latin-ext.woff2'),
    fetchText('fonts/OFL.txt'),
  ])

  add('index.html', buildIndexHtml(course))
  add('player/player.js', playerJs)
  add('player/player.css', playerCss)
  add('course.json', JSON.stringify(course, null, 2))
  // Doublon volontaire : `course.js` permet aussi une ouverture en file:// sans serveur.
  add(
    'course.js',
    `window.__COURSE__ = ${JSON.stringify(course)};\nwindow.__ASSETS__ = ${JSON.stringify(assets)};\n`,
  )
  Object.entries(assets).forEach(([path, markup]) => add(path, markup))
  add('fonts/montserrat-latin.woff2', latin)
  add('fonts/montserrat-latin-ext.woff2', latinExt)
  add('fonts/OFL.txt', license)

  // Le manifeste est ajouté en dernier : il déclare tous les autres fichiers,
  // et n'a pas à se déclarer lui-même.
  zip.file('imsmanifest.xml', buildManifest(course, files))

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  })

  return { blob, filename: `${course.slug}-scorm12.zip`, files, report }
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function downloadJson(course: Course) {
  download(
    new Blob([JSON.stringify(course, null, 2)], { type: 'application/json' }),
    `${course.slug}.json`,
  )
}
