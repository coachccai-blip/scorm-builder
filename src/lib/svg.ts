/**
 * Validation des illustrations SVG.
 * C'est la seule chose que l'IA produit librement en dehors du JSON :
 * elle est donc contrôlée avant d'être acceptée.
 */

export const SVG_MAX_BYTES = 40 * 1024

const ALLOWED_TAGS = new Set([
  'svg', 'g', 'defs', 'title', 'desc', 'style',
  'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'use', 'symbol', 'marker', 'clipPath', 'mask',
  'linearGradient', 'radialGradient', 'stop', 'pattern',
  'filter', 'feGaussianBlur', 'feOffset', 'feMerge', 'feMergeNode',
  'feColorMatrix', 'feBlend', 'feFlood', 'feComposite',
  'animate', 'animateTransform',
])

const EXTERNAL = /(?:https?:)?\/\/|url\(\s*['"]?(?:https?:)?\/\//i

export interface SvgCheck {
  ok: boolean
  errors: string[]
  bytes: number
}

export function validateSvg(markup: string, label = 'SVG'): SvgCheck {
  const errors: string[] = []
  const bytes = new TextEncoder().encode(markup).length

  if (bytes > SVG_MAX_BYTES) {
    errors.push(`${label} : ${Math.round(bytes / 1024)} Ko, la limite est de 40 Ko`)
  }

  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
  if (doc.querySelector('parsererror')) {
    errors.push(`${label} : XML mal formé`)
    return { ok: false, errors, bytes }
  }

  const root = doc.documentElement
  if (root.tagName.toLowerCase() !== 'svg') {
    errors.push(`${label} : la racine n'est pas un élément <svg>`)
    return { ok: false, errors, bytes }
  }
  if (!root.getAttribute('viewBox')) {
    errors.push(`${label} : attribut viewBox obligatoire`)
  }

  const walk = (node: Element) => {
    const tag = node.tagName
    if (!ALLOWED_TAGS.has(tag)) errors.push(`${label} : balise <${tag}> non autorisée`)
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase()
      // Les déclarations de namespace ne chargent rien : ce ne sont pas des ressources.
      if (name === 'xmlns' || name.startsWith('xmlns:')) continue
      if (name.startsWith('on')) errors.push(`${label} : attribut événementiel ${attr.name} interdit`)
      if ((name === 'href' || name === 'xlink:href') && !attr.value.startsWith('#')) {
        errors.push(`${label} : référence externe interdite (${attr.name})`)
      }
      if (EXTERNAL.test(attr.value)) errors.push(`${label} : URL externe interdite dans ${attr.name}`)
    }
    Array.from(node.children).forEach(walk)
  }
  walk(root)

  return { ok: errors.length === 0, errors: [...new Set(errors)], bytes }
}

/** Un `visual.svg` est soit du markup inline, soit un chemin `assets/svg/*.svg`. */
export function isInlineSvg(ref: string): boolean {
  return ref.trim().startsWith('<svg')
}

/** Nom de fichier stable pour une illustration inline, dérivé de sa position. */
export function assetNameFor(loopId: string, index: number): string {
  return `assets/svg/${loopId}-${index}.svg`
}

/**
 * Nettoie un SVG avant affichage dans l'application.
 * Les illustrations viennent de fichiers du dépôt ou d'un JSON importé :
 * on ne les insère jamais telles quelles.
 */
export function sanitizeSvg(markup: string, options: { fill?: boolean } = {}): string | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
  if (doc.querySelector('parsererror')) return null
  const root = doc.documentElement
  if (root.tagName.toLowerCase() !== 'svg') return null

  const strip = (node: Element) => {
    if (!ALLOWED_TAGS.has(node.tagName)) {
      node.remove()
      return
    }
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase()
      if (name === 'xmlns' || name.startsWith('xmlns:')) continue
      const external =
        name.startsWith('on') ||
        ((name === 'href' || name === 'xlink:href') && !attr.value.startsWith('#')) ||
        EXTERNAL.test(attr.value)
      if (external) node.removeAttribute(attr.name)
    }
    Array.from(node.children).forEach(strip)
  }
  strip(root)

  if (options.fill) {
    // La vignette occupe toute la carte : on recadre plutôt que de laisser des marges.
    root.setAttribute('preserveAspectRatio', 'xMidYMid slice')
    root.removeAttribute('width')
    root.removeAttribute('height')
  }
  return new XMLSerializer().serializeToString(root)
}
