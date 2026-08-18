import './player.css'
import { migrate, parseCourse, type Course, type Question } from '../lib/schema'
import { el } from './dom'
import { renderBlock, renderQuestion, requiresInteraction, type BlockContext } from './blocks'
import { buildScreens, allQuestions, computeScore, isComplete, type Screen } from './screens'
import { decodeSuspend, encodeSuspend } from './suspend'
import { ScormBridge } from './scorm'

interface MountOptions {
  /** Résolution des SVG : référence d'asset → markup. */
  assets?: Record<string, string>
  /** Désactive complètement le dialogue SCORM (utilisé par les tests de rendu). */
  tracking?: boolean
}

const LOOP_WORD = { fr: 'Séquence', en: 'Sequence' }
const UI = {
  fr: {
    prev: 'Précédent',
    next: 'Suivant',
    finish: 'Terminer',
    restart: 'Revoir le module',
    summary: 'Ce qu’il faut retenir',
    lockedInteraction: 'Explorez cet écran pour continuer',
    lockedQuestion: 'Choisissez une réponse pour continuer',
    tracked: 'Suivi LMS actif',
    untracked: 'Mode sans suivi (hors LMS)',
    completed: 'Module terminé — progression transmise',
    score: 'bonnes réponses',
    scoreText:
      'Ce score est informatif : il n’y a pas de seuil de réussite. Le quiz sert à ancrer, pas à sanctionner.',
    next_steps: 'Et maintenant',
    question: 'Question',
    of: 'sur',
  },
  en: {
    prev: 'Back',
    next: 'Next',
    finish: 'Finish',
    restart: 'Review the module',
    summary: 'Key takeaways',
    lockedInteraction: 'Explore this screen to continue',
    lockedQuestion: 'Pick an answer to continue',
    tracked: 'LMS tracking on',
    untracked: 'No-tracking mode (outside an LMS)',
    completed: 'Module complete — progress reported',
    score: 'correct answers',
    scoreText:
      'This score is informational: there is no pass mark. The quiz is there to anchor, not to grade.',
    next_steps: 'What next',
    question: 'Question',
    of: 'of',
  },
}

class Player {
  private root: HTMLElement
  private course: Course
  private screens: Screen[]
  private questions: Question[]
  private seen: boolean[]
  private answers: (number | null)[]
  private current = 0
  private blockState = new Map<string, Record<string, unknown>>()
  private interacted = new Set<string>()
  private scorm = new ScormBridge()
  private tracking: boolean
  private assets: Record<string, string>
  private t: (typeof UI)['fr']
  private scene!: HTMLElement
  private steps!: HTMLElement
  private counter!: HTMLElement
  private status!: HTMLElement
  private prevBtn!: HTMLButtonElement
  private nextBtn!: HTMLButtonElement
  private lockNote!: HTMLElement
  private commitTimer: number | null = null
  private onUnload = () => this.teardown()

  constructor(root: HTMLElement, course: Course, options: MountOptions) {
    this.root = root
    this.course = course
    this.assets = options.assets ?? {}
    this.tracking = options.tracking !== false
    this.screens = buildScreens(course)
    this.questions = allQuestions(course)
    this.t = UI[course.lang] ?? UI.fr
    this.seen = new Array(this.screens.length).fill(false)
    this.answers = new Array(this.questions.length).fill(null)

    this.buildChrome()
    if (this.tracking) this.startScorm()
    this.go(this.current, true)
    window.addEventListener('beforeunload', this.onUnload)
    window.addEventListener('keydown', this.onKey)
  }

  /** Démontage explicite : sans cela, deux players se disputeraient le clavier. */
  destroy() {
    window.removeEventListener('beforeunload', this.onUnload)
    window.removeEventListener('keydown', this.onKey)
    if (this.commitTimer !== null) window.clearTimeout(this.commitTimer)
    this.teardown()
  }

  /* ------------------------------------------------------------- chrome */

  private buildChrome() {
    this.root.className = 'lp-root'
    this.root.replaceChildren()

    this.steps = el('div', { class: 'lp-steps', role: 'presentation' })
    this.counter = el('div', { class: 'lp-counter' })
    const head = el('header', { class: 'lp-head' }, [
      el('div', { class: 'lp-brand' }, [document.createTextNode('LEY'), el('b', { text: 'TON' })]),
      el('div', { class: 'lp-head-title', text: this.course.title }),
      this.steps,
      this.counter,
    ])

    this.scene = el('main', { class: 'lp-scene', tabindex: '-1' })

    this.status = el('div', { class: 'lp-status' })
    this.lockNote = el('span', { class: 'lp-locked' })
    this.prevBtn = el('button', { class: 'lp-btn', type: 'button', text: this.t.prev })
    this.nextBtn = el('button', { class: 'lp-btn lp-btn-primary', type: 'button', text: this.t.next })
    this.prevBtn.addEventListener('click', () => this.go(this.current - 1))
    this.nextBtn.addEventListener('click', () => {
      if (this.current >= this.screens.length - 1) this.go(0)
      else this.go(this.current + 1)
    })

    const foot = el('footer', { class: 'lp-foot' }, [
      this.status,
      this.lockNote,
      this.prevBtn,
      this.nextBtn,
    ])

    this.course.loops.forEach(() => {
      this.steps.appendChild(el('div', { class: 'lp-step' }, [el('i')]))
    })

    this.root.appendChild(head)
    this.root.appendChild(this.scene)
    this.root.appendChild(foot)
  }

  private onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
    if (event.key === 'ArrowRight' && !this.nextBtn.disabled) this.nextBtn.click()
    if (event.key === 'ArrowLeft' && !this.prevBtn.disabled) this.prevBtn.click()
  }

  /* -------------------------------------------------------------- SCORM */

  private startScorm() {
    const connected = this.scorm.initialize()
    if (connected) {
      const status = this.scorm.get('cmi.core.lesson_status')
      if (!status || status === 'not attempted' || status === 'unknown') {
        this.scorm.set('cmi.core.lesson_status', 'incomplete')
      }
      const raw = this.scorm.get('cmi.suspend_data')
      const restored = decodeSuspend(raw, this.screens.length, this.questions.length)
      this.seen = restored.seen
      this.answers = restored.answers
      this.current = restored.current
      this.scorm.set('cmi.core.exit', 'suspend')
      this.scorm.commit()
    }
    this.status.textContent = ''
    this.status.appendChild(
      el('b', { text: connected ? this.t.tracked : this.t.untracked }),
    )
  }

  private report() {
    if (!this.tracking) return
    const screen = this.screens[this.current]
    this.scorm.set('cmi.core.lesson_location', screen.key)
    this.scorm.set(
      'cmi.suspend_data',
      encodeSuspend({ seen: this.seen, answers: this.answers, current: this.current }),
    )
    const score = computeScore(this.questions, this.answers)
    this.scorm.set('cmi.core.score.raw', String(score))
    this.scorm.set('cmi.core.score.min', '0')
    this.scorm.set('cmi.core.score.max', '100')
    if (isComplete(this.seen, this.answers)) {
      this.scorm.set('cmi.core.lesson_status', 'completed')
      this.scorm.set('cmi.core.exit', '')
    } else {
      this.scorm.set('cmi.core.exit', 'suspend')
    }
    if (this.commitTimer !== null) window.clearTimeout(this.commitTimer)
    this.commitTimer = window.setTimeout(() => this.scorm.commit(), 400)
  }

  private reportInteraction(index: number, chosen: number) {
    if (!this.tracking) return
    const question = this.questions[index]
    const key = `cmi.interactions.${index}`
    this.scorm.set(`${key}.id`, question.id)
    this.scorm.set(`${key}.type`, 'choice')
    this.scorm.set(`${key}.student_response`, String.fromCharCode(97 + chosen))
    this.scorm.set(`${key}.correct_responses.0.pattern`, String.fromCharCode(97 + question.answer))
    this.scorm.set(`${key}.result`, chosen === question.answer ? 'correct' : 'wrong')
  }

  private teardown() {
    if (!this.tracking) return
    this.report()
    this.scorm.commit()
    this.scorm.finish()
  }

  /* --------------------------------------------------------- navigation */

  private stateFor(key: string): Record<string, unknown> {
    let state = this.blockState.get(key)
    if (!state) {
      state = {}
      this.blockState.set(key, state)
    }
    return state
  }

  private canLeave(index: number): boolean {
    const screen = this.screens[index]
    if (screen.kind === 'check') return this.answers[screen.questionIndex] !== null
    if (screen.kind === 'block' && requiresInteraction(screen.block)) {
      return this.interacted.has(screen.key)
    }
    return true
  }

  private go(index: number, initial = false) {
    const target = Math.max(0, Math.min(index, this.screens.length - 1))
    if (!initial && target > this.current && !this.canLeave(this.current)) return
    this.current = target
    this.seen[target] = true
    this.render()
    this.report()
  }

  private render() {
    const screen = this.screens[this.current]
    const loop = this.course.loops[screen.loopIndex]
    const eyebrow =
      screen.kind === 'summary'
        ? this.t.summary
        : `${LOOP_WORD[this.course.lang] ?? LOOP_WORD.fr} ${screen.loopIndex + 1} · ${loop.title}`

    const ctx: BlockContext = {
      svg: (ref) => this.assets[ref] ?? (ref.trim().startsWith('<svg') ? ref : null),
      onInteraction: () => {
        this.interacted.add(screen.key)
        this.updateControls()
      },
      eyebrow,
      state: this.stateFor(screen.key),
    }

    let view: HTMLElement
    if (screen.kind === 'block') {
      view = renderBlock(screen.block, ctx)
    } else if (screen.kind === 'check') {
      const done = this.answers[screen.questionIndex]
      view = renderQuestion(screen.question, {
        ...ctx,
        position: `${this.t.question} ${screen.questionIndex + 1} ${this.t.of} ${this.questions.length}`,
        streak: this.streak(),
        answered: done,
        onAnswer: (choice) => {
          this.answers[screen.questionIndex] = choice
          this.reportInteraction(screen.questionIndex, choice)
          this.updateControls()
          this.report()
        },
      })
    } else {
      view = this.renderSummary()
    }

    this.scene.replaceChildren(view)
    // Retour en haut immédiat : un défilement animé ferait bouger la cible
    // d'un clic pendant toute la durée de l'animation d'entrée.
    this.scene.scrollTo({ top: 0, behavior: 'auto' })
    this.updateControls()
  }

  private streak(): number {
    let streak = 0
    for (let i = 0; i < this.answers.length; i++) {
      const answer = this.answers[i]
      const question = this.questions[i]
      if (answer === null) break
      if (answer === question.answer) streak++
      else streak = 0
    }
    return streak
  }

  private renderSummary(): HTMLElement {
    const root = el('section', { class: 'lp-screen' })
    root.appendChild(el('div', { class: 'lp-eyebrow', text: this.t.summary }))
    root.appendChild(el('h2', { class: 'lp-h', text: this.course.title }))

    const list = el('ul', { class: 'lp-takeaways' })
    this.course.summary.takeaways.forEach((text) =>
      list.appendChild(el('li', { class: 'lp-takeaway', text })),
    )
    root.appendChild(list)

    const correct = this.answers.reduce(
      (n: number, a, i) => n + (a !== null && a === this.questions[i].answer ? 1 : 0),
      0,
    )
    if (this.questions.length) {
      root.appendChild(
        el('div', { class: 'lp-score' }, [
          el('div', { class: 'lp-score-value', text: `${correct}/${this.questions.length}` }),
          el('div', { class: 'lp-score-text' }, [
            el('div', { text: this.t.score }),
            el('div', { text: this.t.scoreText }),
          ]),
        ]),
      )
    }

    root.appendChild(
      el('div', { class: 'lp-next' }, [
        el('b', { text: this.t.next_steps }),
        el('span', { text: this.course.summary.nextSteps }),
      ]),
    )
    return root
  }

  private updateControls() {
    const screen = this.screens[this.current]
    const last = this.current === this.screens.length - 1
    this.prevBtn.disabled = this.current === 0
    this.nextBtn.textContent = last ? this.t.restart : this.t.next
    const blocked = !this.canLeave(this.current) && !last
    this.nextBtn.disabled = blocked
    this.lockNote.textContent = blocked
      ? screen.kind === 'check'
        ? this.t.lockedQuestion
        : this.t.lockedInteraction
      : ''

    this.counter.textContent = `${this.current + 1} / ${this.screens.length}`

    // Progression par boucle : le segment de la boucle courante est mis en avant.
    const perLoop = this.course.loops.map((_, i) => {
      const indexes = this.screens.map((s, si) => (s.loopIndex === i && s.kind !== 'summary' ? si : -1)).filter((n) => n >= 0)
      const done = indexes.filter((si) => this.seen[si]).length
      return indexes.length ? done / indexes.length : 0
    })
    Array.from(this.steps.children).forEach((node, i) => {
      const fill = node.firstElementChild as HTMLElement
      fill.style.width = `${Math.round(perLoop[i] * 100)}%`
      node.classList.toggle('is-current', i === screen.loopIndex && screen.kind !== 'summary')
    })

    if (isComplete(this.seen, this.answers)) {
      this.status.replaceChildren(el('b', { text: this.t.completed }))
    }
  }
}

/* ---------------------------------------------------------------- montage */

function showError(root: HTMLElement, title: string, details: string[]) {
  root.replaceChildren(
    el('div', { class: 'lp-error' }, [
      el('strong', { text: title }),
      el('ul', {}, details.map((d) => el('li', { text: d }))),
    ]),
  )
}

/** Instance courante : un seul player vivant à la fois dans un document. */
let active: { player: Player; signature: string } | null = null

export function mount(root: HTMLElement, raw: unknown, options: MountOptions = {}) {
  // Un message dupliqué ne doit pas réinitialiser un module déjà en cours de lecture.
  const signature = JSON.stringify(raw)
  if (active && active.signature === signature) return active.player

  const result = parseCourse(migrate(raw))
  if (!result.ok) {
    showError(
      root,
      'Ce cours ne respecte pas le schéma et ne peut pas être affiché.',
      result.issues.map((i) => `${i.path} — ${i.message}`),
    )
    active = null
    return null
  }
  active?.player.destroy()
  const player = new Player(root, result.course, options)
  active = { player, signature }
  return player
}

/** Point d'entrée autonome, utilisé tel quel dans le paquet SCORM. */
async function boot() {
  const root = document.getElementById('app') ?? document.body
  const globals = window as unknown as {
    __COURSE__?: unknown
    __ASSETS__?: Record<string, string>
    __PLAYER_MANUAL__?: boolean
  }
  if (globals.__PLAYER_MANUAL__) return

  let mounted = false

  if (globals.__COURSE__) {
    mount(root, globals.__COURSE__, { assets: globals.__ASSETS__ })
    return
  }

  // Aperçu dans l'application : le cours arrive par postMessage.
  window.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; course?: unknown; assets?: Record<string, string> }
    if (data?.type === 'leyton:load-course') {
      mounted = true
      mount(root, data.course, { assets: data.assets })
    }
  })
  window.parent?.postMessage({ type: 'leyton:player-ready' }, '*')

  // Paquet SCORM sans course.js : on lit course.json à côté de index.html.
  try {
    const response = await fetch('course.json', { cache: 'no-store' })
    if (response.ok && !mounted) mount(root, await response.json(), {})
  } catch {
    /* hors LMS et sans données : on attend simplement le postMessage */
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else void boot()
}
