/**
 * Bibliothèque d'icônes vectorielles du player.
 * Dessinées ici une fois pour toutes : un cours ne référence qu'un nom, jamais du markup.
 * Trait uniforme, 24×24, `currentColor` — elles héritent donc de la couleur du contexte.
 */

export const ICONS = {
  target: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12h9M17.5 6.5V3l3.5 1-1 3.5-3.5-1Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2',
  shield: 'M12 3 5 6v5.5c0 4 3 7.5 7 9.5 4-2 7-5.5 7-9.5V6l-7-3ZM9 12l2 2 4-4',
  document: 'M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6',
  euro: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 9a4 4 0 0 0-6.5 3 4 4 0 0 0 6.5 3M7.5 11h6M7.5 13.5h6',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
  flask: 'M10 3h4M11 3v6l-5 9a2 2 0 0 0 1.8 3h8.4a2 2 0 0 0 1.8-3l-5-9V3M8 15h8',
  balance: 'M12 4v16M6 20h12M12 6 5 9m7-3 7 3M5 9l-2 5a3 3 0 0 0 4 0l-2-5Zm14 0-2 5a3 3 0 0 0 4 0l-2-5Z',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15 9l-2 4-4 2 2-4 4-2Z',
  warning: 'M12 4 3 19h18L12 4ZM12 10v4M12 17h.01',
  check: 'M5 12.5 10 17.5 19 7',
  layers: 'M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5M3 17.5l9 5 9-5',
  route: 'M6 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 9v4a4 4 0 0 1-4 4h-4a4 4 0 0 0-4 2',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20a6 6 0 0 1 12 0M17 5.2a3.5 3.5 0 0 1 0 6.6M18 20a6 6 0 0 0-2-4.5',
  calendar: 'M4 6h16v14H4V6ZM8 3v5M16 3v5M4 11h16',
  lightbulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z',
  chart: 'M4 20h16M7 20V11M12 20V5M17 20v-7',
  lock: 'M6 11h12v9H6v-9ZM9 11V8a3 3 0 0 1 6 0v3',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l4.5 4.5',
} as const

export type IconName = keyof typeof ICONS

export const ICON_NAMES = Object.keys(ICONS) as IconName[]

const NS = 'http://www.w3.org/2000/svg'

export function renderIcon(name: string, size = 22): SVGSVGElement | null {
  const path = ICONS[name as IconName]
  if (!path) return null
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('fill', 'none')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.classList.add('lp-icon')
  const node = document.createElementNS(NS, 'path')
  node.setAttribute('d', path)
  node.setAttribute('stroke', 'currentColor')
  node.setAttribute('stroke-width', '1.7')
  node.setAttribute('stroke-linecap', 'round')
  node.setAttribute('stroke-linejoin', 'round')
  svg.appendChild(node)
  return svg
}
