import { VIDEO_PROVIDERS, type Block, type Visual } from '../lib/schema'
import { el, mountSvg } from './dom'
import { renderIcon } from './icons'

export interface BlockContext {
  /** Rend le contenu d'un SVG à partir de sa référence (chemin d'asset ou markup inline). */
  svg(ref: string): string | null
  /** Appelé quand l'apprenant a réellement manipulé le bloc — sert à débloquer « Suivant ». */
  onInteraction(): void
  /** Étiquette de la boucle courante, affichée en surtitre. */
  eyebrow: string
  /** Langue du module, pour les quelques textes que le player ajoute lui-même. */
  lang: 'fr' | 'en'
  /** État persistant du bloc, conservé entre deux visites de l'écran. */
  state: Record<string, unknown>
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

/**
 * Formulations de retour. Sur cinq questions, un texte figé s'use vite ;
 * le « pourquoi » reste propre à la question, seule l'amorce varie.
 */
const PRAISE = {
  fr: ['Exactement', 'C’est ça', 'Bien vu', 'Tout juste'],
  en: ['Exactly', 'That’s it', 'Well spotted', 'Spot on'],
}
const NUDGE = {
  fr: ['Pas tout à fait', 'Presque', 'On y est presque', 'Pas cette fois'],
  en: ['Not quite', 'Almost', 'Nearly there', 'Not this time'],
}
/** Quand l'apprenant s'était dit sûr et se trompe, le ton se fait plus doux. */
const REASSURE = {
  fr: 'C’est un piège classique',
  en: 'This one catches a lot of people',
}

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Anime le chiffre d'ouverture depuis zéro. Le texte reste intact si aucun nombre
 * n'y figure, et l'animation est désactivée si l'utilisateur a demandé moins de mouvement.
 */
function countUp(node: HTMLElement, value: string, delay: number) {
  const match = value.match(/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/)
  if (!match || reducedMotion()) {
    node.textContent = value
    return
  }
  const [, before, digits, after] = match
  const target = Number(digits.replace(',', '.'))
  const decimals = digits.includes(',') || digits.includes('.') ? 1 : 0
  const duration = 900
  let start: number | null = null
  node.textContent = `${before}0${after}`
  const step = (timestamp: number) => {
    if (start === null) start = timestamp
    const ratio = Math.min(1, (timestamp - start) / duration)
    const eased = 1 - (1 - ratio) ** 3
    const shown = (target * eased).toFixed(decimals).replace('.', ',')
    node.textContent = `${before}${decimals ? shown : Math.round(target * eased)}${after}`
    if (ratio < 1) requestAnimationFrame(step)
    else node.textContent = value
  }
  setTimeout(() => requestAnimationFrame(step), delay)
}

/** Petite salve de particules à la bonne réponse. Purement décorative. */
function burst(anchor: HTMLElement) {
  if (reducedMotion()) return
  const layer = el('span', { class: 'lp-burst', 'aria-hidden': 'true' })
  for (let i = 0; i < 10; i++) {
    const spark = el('i')
    spark.style.setProperty('--a', `${(360 / 10) * i}deg`)
    spark.style.setProperty('--d', `${28 + (i % 3) * 12}px`)
    layer.appendChild(spark)
  }
  anchor.appendChild(layer)
  setTimeout(() => layer.remove(), 900)
}

interface Decor {
  emoji?: string
  icon?: string
}

/** Pastille décorative : emoji si le cours en propose un, sinon icône vectorielle. */
function badge(decor: Decor, size = 22): HTMLElement | null {
  if (decor.emoji) {
    return el('span', { class: 'lp-emoji', 'aria-hidden': 'true', text: decor.emoji })
  }
  if (decor.icon) {
    const svg = renderIcon(decor.icon, size)
    if (!svg) return null
    const wrap = el('span', { class: 'lp-ico', 'aria-hidden': 'true' })
    wrap.appendChild(svg)
    return wrap
  }
  return null
}

/** Variante inline, posée devant un texte (point clé, choix, catégorie). */
function inlineBadge(decor: Decor): HTMLElement | null {
  const node = badge(decor, 18)
  if (node) node.classList.add('lp-badge-inline')
  return node
}

function heading(
  ctx: BlockContext,
  text: string,
  decor: Decor = {},
  level: 1 | 2 = 2,
): DocumentFragment {
  const frag = document.createDocumentFragment()
  frag.appendChild(el('div', { class: 'lp-eyebrow', text: ctx.eyebrow }))
  const mark = badge(decor, 26)
  const title = el(level === 1 ? 'h1' : 'h2', { class: 'lp-h' })
  if (mark) {
    mark.classList.add('lp-badge-title')
    title.appendChild(mark)
  }
  title.appendChild(document.createTextNode(text))
  frag.appendChild(title)
  return frag
}

function renderVisual(ctx: BlockContext, visual: Visual | undefined): HTMLElement | null {
  if (!visual) return null
  const markup = ctx.svg(visual.svg)
  if (!markup) return null
  const wrap = el('figure', { class: 'lp-visual', 'data-animate': visual.animate ?? 'reveal' })
  wrap.style.margin = '22px 0 6px'
  if (!mountSvg(wrap, markup)) return null
  if (visual.caption) wrap.appendChild(el('figcaption', { class: 'lp-caption', text: visual.caption }))
  return wrap
}

/* ------------------------------------------------------------------ hero */

function renderHero(block: Extract<Block, { type: 'hero' }>, ctx: BlockContext): HTMLElement {
  const root = el('section', { class: 'lp-screen lp-hero' })
  root.appendChild(heading(ctx, block.title, block, 1))
  root.appendChild(el('p', { class: 'lp-hero-tagline', text: block.tagline }))

  const figures = el('div', { class: 'lp-figures' })
  block.figures.forEach((f, i) => {
    const mark = badge(f, 20)
    const value = el('div', { class: 'lp-figure-value' })
    countUp(value, f.value, 260 + i * 140)
    figures.appendChild(
      el('div', { class: 'lp-figure' }, [
        mark ? el('div', { class: 'lp-figure-mark' }, [mark]) : null,
        value,
        el('div', { class: 'lp-figure-label', text: f.label }),
      ]),
    )
  })
  root.appendChild(figures)

  const visual = renderVisual(ctx, block.visual)
  if (visual) root.appendChild(visual)
  return root
}

/* ------------------------------------------------------------- narrative */

function renderNarrative(
  block: Extract<Block, { type: 'narrative' }>,
  ctx: BlockContext,
): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))

  const body = el('div', { class: 'lp-body' })
  block.body.forEach((p) => body.appendChild(el('p', { text: p })))
  root.appendChild(body)

  const visual = renderVisual(ctx, block.visual)
  if (visual) root.appendChild(visual)

  if (block.callout) {
    const calloutMark = badge(block.callout, 20)
    root.appendChild(
      el('aside', { class: 'lp-callout' }, [
        calloutMark,
        el('div', {}, [
          el('div', { class: 'lp-callout-label', text: block.callout.label }),
          el('div', { class: 'lp-callout-text', text: block.callout.text }),
        ]),
      ]),
    )
  }
  return root
}

/* -------------------------------------------------------------- hotspots */

function renderHotspots(
  block: Extract<Block, { type: 'hotspots' }>,
  ctx: BlockContext,
): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))
  root.appendChild(el('p', { class: 'lp-hint', text: block.hint }))

  const stage = el('div', { class: 'lp-hotspot-stage lp-visual' })
  const markup = ctx.svg(block.svg)
  const svg = markup ? mountSvg(stage, markup) : null

  const panel = el('div', { class: 'lp-hot-panel', role: 'status', 'aria-live': 'polite' })
  const empty = el('p', { class: 'lp-hot-empty', text: 'Sélectionnez un point pour afficher son explication.' })
  panel.appendChild(empty)

  const visited = (ctx.state.visited as Set<number> | undefined) ?? new Set<number>()
  ctx.state.visited = visited

  // Le repère vient d'abord du cours : c'est lui qui fait autorité sur la position
  // des pastilles. À défaut — cours écrits avant l'introduction du champ — on lit
  // celui du fichier SVG lui-même, ce qui reste plus juste qu'une valeur figée.
  const declared = block.viewBox?.split(/[\s,]+/).map(Number)
  const fromFile = svg?.getAttribute('viewBox')?.split(/[\s,]+/).map(Number)
  const source = declared?.length === 4 ? declared : fromFile?.length === 4 ? fromFile : null
  const [vx, vy, vw, vh] = source ?? [0, 0, 700, 340]

  const buttons: HTMLButtonElement[] = []

  const open = (index: number) => {
    const point = block.points[index]
    visited.add(index)
    ctx.onInteraction()
    const mark = inlineBadge(point)
    const title = el('h4')
    if (mark) title.appendChild(mark)
    title.appendChild(document.createTextNode(point.label))
    panel.replaceChildren(title, el('p', { text: point.text }))
    buttons.forEach((b, i) => {
      b.classList.toggle('is-open', i === index)
      b.classList.toggle('is-done', visited.has(i))
      b.setAttribute('aria-expanded', i === index ? 'true' : 'false')
    })
  }

  block.points.forEach((point, index) => {
    const button = el('button', {
      class: 'lp-hot',
      type: 'button',
      'aria-label': `${point.label} — point ${index + 1} sur ${block.points.length}`,
      'aria-expanded': 'false',
    })
    if (point.emoji) button.textContent = point.emoji
    else {
      const icon = point.icon ? renderIcon(point.icon, 16) : null
      if (icon) button.appendChild(icon)
      else button.textContent = String(index + 1)
    }
    button.style.left = `${((point.x - vx) / vw) * 100}%`
    button.style.top = `${((point.y - vy) / vh) * 100}%`
    button.addEventListener('click', () => open(index))
    stage.appendChild(button)
    buttons.push(button)
  })

  if (visited.size) {
    buttons.forEach((b, i) => b.classList.toggle('is-done', visited.has(i)))
  }

  root.appendChild(stage)
  root.appendChild(panel)
  return root
}

/* ------------------------------------------------------------ slider-sim */

function renderSliderSim(
  block: Extract<Block, { type: 'slider-sim' }>,
  ctx: BlockContext,
): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))
  if (block.intro) root.appendChild(el('div', { class: 'lp-body' }, [el('p', { text: block.intro })]))

  const grid = el('div', { class: 'lp-sim' })
  const left = el('div', { class: 'lp-sim-visual lp-visual' })
  const markup = block.svg ? ctx.svg(block.svg) : null
  const svg = markup ? mountSvg(left, markup) : null

  const right = el('div')
  const value = el('div', { class: 'lp-slider-value' })
  const range = el('input', {
    type: 'range',
    class: 'lp-range',
    min: block.param.min,
    max: block.param.max,
    step: block.param.step,
    value: block.param.default,
    'aria-label': block.param.label,
  })
  const readouts = el('dl', { class: 'lp-readouts' })
  const gauge = el('div', { class: 'lp-gauge' }, [el('i')])
  const gaugeFill = gauge.firstElementChild as HTMLElement

  right.appendChild(
    el('div', { class: 'lp-slider-wrap' }, [
      el('div', { class: 'lp-slider-top' }, [
        el('div', { class: 'lp-slider-label', text: block.param.label }),
        value,
      ]),
      range,
    ]),
  )
  right.appendChild(readouts)
  right.appendChild(gauge)

  const stageFor = (v: number) =>
    block.stages.find((s) => v <= s.upTo) ?? block.stages[block.stages.length - 1]

  const apply = (v: number) => {
    const stage = stageFor(v)
    value.textContent = `${v}${block.param.unit}`
    readouts.replaceChildren()
    Object.entries(stage.readouts).forEach(([label, text]) => {
      readouts.appendChild(
        el('div', { class: 'lp-readout' }, [el('dt', { text: label }), el('dd', { text })]),
      )
    })
    gaugeFill.style.width = `${stage.gauge}%`
    // Bascule entre états dessinés : pas de morphing de chemin, trop fragile.
    if (svg) {
      ;['low', 'mid', 'high'].forEach((name) => {
        const node = svg.querySelector(`#state-${name}`)
        if (node) node.setAttribute('data-off', name === stage.visualState ? '0' : '1')
      })
    }
  }

  let interacted = false
  range.addEventListener('input', () => {
    apply(Number(range.value))
    if (!interacted) {
      interacted = true
      ctx.onInteraction()
    }
  })

  const initial = (ctx.state.value as number | undefined) ?? block.param.default
  range.value = String(initial)
  apply(initial)
  range.addEventListener('change', () => {
    ctx.state.value = Number(range.value)
  })

  grid.appendChild(left)
  grid.appendChild(right)
  root.appendChild(grid)
  return root
}

/* -------------------------------------------------------------- branching */

function renderBranching(
  block: Extract<Block, { type: 'branching' }>,
  ctx: BlockContext,
): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))
  root.appendChild(el('div', { class: 'lp-situation', text: block.situation }))

  const list = el('div', { class: 'lp-choices' })
  const outcome = el('div', { role: 'status', 'aria-live': 'polite' })
  const buttons: HTMLButtonElement[] = []

  const pick = (index: number) => {
    const choice = block.choices[index]
    ctx.state.picked = index
    ctx.onInteraction()
    buttons.forEach((b, i) => {
      b.disabled = true
      b.setAttribute('data-picked', i === index ? '1' : '0')
    })
    outcome.replaceChildren(
      el('div', { class: 'lp-outcome', 'data-quality': choice.quality }, [
        el('h4', { text: 'Ce qui se passe ensuite' }),
        el('p', { text: choice.outcome }),
        el('p', { class: 'lp-debrief', text: block.debrief }),
      ]),
    )
  }

  block.choices.forEach((choice, index) => {
    const button = el('button', { class: 'lp-choice', type: 'button' })
    const mark = inlineBadge(choice)
    if (mark) button.appendChild(mark)
    button.appendChild(document.createTextNode(choice.label))
    button.addEventListener('click', () => pick(index))
    list.appendChild(button)
    buttons.push(button)
  })

  root.appendChild(list)
  root.appendChild(outcome)
  if (typeof ctx.state.picked === 'number') pick(ctx.state.picked)
  return root
}

/* ---------------------------------------------------------------- sorting */

function renderSorting(block: Extract<Block, { type: 'sorting' }>, ctx: BlockContext): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))
  root.appendChild(el('p', { class: 'lp-hint', text: block.instructions }))

  const grid = el('div', { class: 'lp-sort' })
  const pool = el('div', { class: 'lp-sort-pool', role: 'list' })
  const bucketsWrap = el('div', { class: 'lp-buckets' })

  const placed = (ctx.state.placed as Record<number, string> | undefined) ?? {}
  ctx.state.placed = placed
  let picked: number | null = null

  const itemNodes: HTMLButtonElement[] = []
  const bucketNodes = new Map<string, HTMLElement>()

  const setPicked = (index: number | null) => {
    picked = index
    itemNodes.forEach((n, i) => n.classList.toggle('is-picked', i === index))
    bucketNodes.forEach((n) => n.classList.toggle('is-target', index !== null))
  }

  const place = (index: number, bucketId: string) => {
    const item = block.items[index]
    if (placed[index]) return
    placed[index] = bucketId
    ctx.onInteraction()
    const node = itemNodes[index]
    const correct = item.target === bucketId
    node.setAttribute('data-state', correct ? 'ok' : 'ko')
    node.disabled = true
    node.draggable = false
    node.appendChild(el('small', { text: item.feedback }))
    const bucket = bucketNodes.get(bucketId)
    if (bucket) bucket.appendChild(node)
    setPicked(null)
  }

  block.items.forEach((item, index) => {
    const node = el('button', {
      class: 'lp-item',
      type: 'button',
      draggable: 'true',
      role: 'listitem',
      text: item.text,
    })
    node.addEventListener('click', () => {
      if (placed[index]) return
      setPicked(picked === index ? null : index)
    })
    node.addEventListener('dragstart', (event) => {
      if (placed[index]) return
      setPicked(index)
      node.classList.add('is-dragging')
      ;(event as DragEvent).dataTransfer?.setData('text/plain', String(index))
    })
    node.addEventListener('dragend', () => node.classList.remove('is-dragging'))
    itemNodes.push(node)
    pool.appendChild(node)
  })

  block.buckets.forEach((bucket) => {
    const node = el('div', { class: 'lp-bucket' })
    const pickButton = el('button', {
      class: 'lp-bucket-pick',
      type: 'button',
      text: 'Y placer',
      'aria-label': `Placer l’élément sélectionné dans « ${bucket.label} »`,
    })
    pickButton.addEventListener('click', () => {
      if (picked !== null) place(picked, bucket.id)
    })
    const bucketMark = inlineBadge(bucket)
    const bucketTitle = el('span')
    if (bucketMark) bucketTitle.appendChild(bucketMark)
    bucketTitle.appendChild(document.createTextNode(bucket.label))
    node.appendChild(el('div', { class: 'lp-bucket-label' }, [bucketTitle, pickButton]))
    node.addEventListener('dragover', (event) => {
      event.preventDefault()
      node.classList.add('is-target')
    })
    node.addEventListener('dragleave', () => node.classList.remove('is-target'))
    node.addEventListener('drop', (event) => {
      event.preventDefault()
      node.classList.remove('is-target')
      const raw = (event as DragEvent).dataTransfer?.getData('text/plain')
      const index = raw ? Number(raw) : picked
      if (index !== null && index !== undefined && Number.isFinite(index)) place(index, bucket.id)
    })
    bucketNodes.set(bucket.id, node)
    bucketsWrap.appendChild(node)
  })

  grid.appendChild(pool)
  grid.appendChild(bucketsWrap)
  root.appendChild(grid)

  // Restauration d'un tri déjà commencé.
  Object.entries(placed).forEach(([index, bucketId]) => {
    const i = Number(index)
    const item = block.items[i]
    const node = itemNodes[i]
    if (!item || !node) return
    node.setAttribute('data-state', item.target === bucketId ? 'ok' : 'ko')
    node.disabled = true
    node.draggable = false
    node.appendChild(el('small', { text: item.feedback }))
    bucketNodes.get(bucketId)?.appendChild(node)
  })

  return root
}

/* ------------------------------------------------------------- keypoints */

function renderKeypoints(
  block: Extract<Block, { type: 'keypoints' }>,
  ctx: BlockContext,
): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))
  const list = el('ul', { class: 'lp-keypoints' })
  block.points.forEach((point, i) => {
    const item = typeof point === 'string' ? { text: point } : point
    const mark = badge(item, 20)
    list.appendChild(
      el('li', { class: 'lp-keypoint' }, [
        mark ?? el('b', { text: `0${i + 1}` }),
        el('span', { text: item.text }),
      ]),
    )
  })
  root.appendChild(list)
  return root
}

/* ------------------------------------------------------------------ quiz */

export interface QuestionView {
  text: string
  options: string[]
  answer: number
  why: string
  confidence?: { enabled: boolean; prompt: string; options: string[] }
}

/** Choix stable pour une question donnée : le texte ne change pas d'une visite à l'autre. */
function pick(bank: string[], seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  return bank[hash % bank.length]
}

export function renderQuestion(
  question: QuestionView,
  ctx: BlockContext & {
    lang: 'fr' | 'en'
    position: string
    streak: number
    answered: number | null
    confidence: number | null
    onConfidence(index: number): void
    onAnswer(index: number): void
  },
): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  const t = ctx.lang === 'en' ? 'en' : 'fr'
  root.appendChild(
    el('div', { class: 'lp-quiz-meta' }, [
      el('span', { text: ctx.position }),
      el('span', {
        class: 'lp-streak',
        text: ctx.streak > 1 ? (t === 'fr' ? `${ctx.streak} d’affilée` : `${ctx.streak} in a row`) : '',
      }),
    ]),
  )
  root.appendChild(el('h2', { class: 'lp-h', text: question.text }))

  const options = el('div', { class: 'lp-options' })
  const why = el('div', { role: 'status', 'aria-live': 'polite' })
  const buttons: HTMLButtonElement[] = []

  const lock = (chosen: number, celebrate = false) => {
    buttons.forEach((b, i) => {
      b.disabled = true
      if (i === question.answer) b.setAttribute('data-state', 'ok')
      else if (i === chosen) b.setAttribute('data-state', 'ko')
      else b.setAttribute('data-state', 'dim')
    })
    const good = chosen === question.answer
    if (good && celebrate) burst(buttons[chosen])

    // Le ton s'ajuste : se tromper en étant sûr de soi mérite d'être désamorcé.
    const wasConfident = ctx.confidence === 0
    const heading = good
      ? pick(PRAISE[t], question.text)
      : wasConfident
        ? REASSURE[t]
        : pick(NUDGE[t], question.text)

    why.replaceChildren(
      el('div', { class: 'lp-why' }, [el('h4', { text: heading }), el('p', { text: question.why })]),
    )
  }

  question.options.forEach((option, index) => {
    const button = el('button', { class: 'lp-option', type: 'button' }, [
      el('span', { class: 'lp-option-key', text: LETTERS[index] ?? String(index + 1) }),
      el('span', { text: option }),
    ])
    button.addEventListener('click', () => {
      if (ctx.answered !== null) return
      ctx.onAnswer(index)
      lock(index, true)
    })
    options.appendChild(button)
    buttons.push(button)
  })

  // --- question de confiance, posée avant la réponse
  const asksConfidence =
    question.confidence?.enabled !== false && question.confidence !== undefined
  const needsConfidence = asksConfidence && ctx.confidence === null && ctx.answered === null

  if (asksConfidence && question.confidence) {
    const row = el('div', { class: 'lp-confidence' }, [
      el('span', { class: 'lp-confidence-prompt', text: question.confidence.prompt }),
    ])
    question.confidence.options.forEach((label, index) => {
      const button = el('button', {
        class: 'lp-confidence-btn',
        type: 'button',
        text: label,
        'aria-pressed': ctx.confidence === index ? 'true' : 'false',
      })
      if (ctx.confidence === index) button.classList.add('is-picked')
      button.addEventListener('click', () => {
        if (ctx.confidence !== null) return
        ctx.onConfidence(index)
      })
      row.appendChild(button)
    })
    root.appendChild(row)
  }

  if (needsConfidence) {
    buttons.forEach((b) => {
      b.disabled = true
      b.setAttribute('data-state', 'waiting')
    })
  }

  root.appendChild(options)
  root.appendChild(why)
  if (ctx.answered !== null) lock(ctx.answered)
  return root
}

/* ----------------------------------------------------------------- video */

/**
 * Vidéo tierce, embarquée en iframe. C'est la seule ressource externe autorisée
 * dans un paquet : l'écran a besoin d'un accès internet pour s'afficher.
 * Elle ne bloque jamais la navigation — vue = écran affiché, comme partout ailleurs.
 */
function renderVideo(block: Extract<Block, { type: 'video' }>, ctx: BlockContext): HTMLElement {
  const root = el('section', { class: 'lp-screen' })
  root.appendChild(heading(ctx, block.heading, block))

  const frame = el('div', { class: 'lp-video' })
  const iframe = el('iframe', {
    src: `https://${VIDEO_PROVIDERS[block.provider]}/embed/${block.videoId}?rel=0`,
    title: block.heading,
    loading: 'lazy',
    allow: 'accelerometer; clipboard-write; encrypted-media; picture-in-picture',
    allowfullscreen: true,
    referrerpolicy: 'strict-origin-when-cross-origin',
  })
  frame.appendChild(iframe)
  root.appendChild(frame)

  if (block.caption) root.appendChild(el('p', { class: 'lp-caption lp-video-caption', text: block.caption }))
  root.appendChild(
    el('p', {
      class: 'lp-video-note',
      text:
        ctx.lang === 'en'
          ? 'This screen streams an external video: it needs an internet connection.'
          : 'Cet écran diffuse une vidéo externe : il nécessite une connexion internet.',
    }),
  )
  return root
}

/* -------------------------------------------------------------- dispatch */

export function renderBlock(block: Block, ctx: BlockContext): HTMLElement {
  switch (block.type) {
    case 'hero':
      return renderHero(block, ctx)
    case 'narrative':
      return renderNarrative(block, ctx)
    case 'hotspots':
      return renderHotspots(block, ctx)
    case 'slider-sim':
      return renderSliderSim(block, ctx)
    case 'branching':
      return renderBranching(block, ctx)
    case 'sorting':
      return renderSorting(block, ctx)
    case 'keypoints':
      return renderKeypoints(block, ctx)
    case 'video':
      return renderVideo(block, ctx)
  }
}

/** Un bloc dont la manipulation conditionne le passage à l'écran suivant. */
export function requiresInteraction(block: Block): boolean {
  return block.type === 'branching' || block.type === 'sorting' || block.type === 'hotspots'
}
