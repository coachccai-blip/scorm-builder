/** Fabriques DOM minimales. Le texte du cours passe toujours par `textContent`. */

type Attrs = Record<string, string | number | boolean | undefined>

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: (Node | string | null | undefined)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue
    if (key === 'class') node.className = String(value)
    else if (key === 'text') node.textContent = String(value)
    else node.setAttribute(key, value === true ? '' : String(value))
  }
  for (const child of children) {
    if (child === null || child === undefined) continue
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child)
  }
  return node
}

/**
 * Insère un SVG déjà validé (parsing XML, liste blanche de balises, pas de script,
 * pas de référence externe) dans un conteneur.
 */
export function mountSvg(container: HTMLElement, markup: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
  const svg = doc.querySelector('svg')
  if (!svg || doc.querySelector('parsererror')) return null
  svg.querySelectorAll('script, foreignObject').forEach((n) => n.remove())
  const imported = document.importNode(svg, true) as SVGSVGElement
  container.appendChild(imported)
  return imported
}
