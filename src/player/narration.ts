/**
 * Narration d'un écran.
 *
 * Deux sources, dans cet ordre :
 *  1. un vrai fichier audio, si le cours en déclare un pour cet écran ;
 *  2. sinon, la voix du navigateur (Web Speech API) — rien à embarquer,
 *     fonctionne hors ligne.
 *
 * Le repli est un filet de sécurité, pas seulement un défaut : il se déclenche
 * aussi quand un fichier déclaré est introuvable ou cassé au moment de la lecture.
 * Aucun de ces cas ne doit interrompre le module ni lever d'exception.
 */

const EMOJI =
  /\p{Extended_Pictographic}(?:️)?(?:‍\p{Extended_Pictographic}(?:️)?)*/gu

/** Pause entre deux segments, à vitesse normale. */
export const SEGMENT_PAUSE_MS = 1000

/** Vitesse rapide. ×1,5 a été essayé puis abandonné : la voix devenait incompréhensible. */
export const FAST_RATE = 1.2

export type NarrationState = 'idle' | 'speaking'

/**
 * Découpe le contenu affiché en segments narrables.
 * On s'appuie sur `innerText`, qui insère déjà un saut de ligne entre éléments de
 * bloc : le découpage suit donc automatiquement ce qui est réellement à l'écran,
 * sans table de correspondance à maintenir par type de bloc.
 */
export function segmentsFrom(node: HTMLElement): string[] {
  return rawLines(node)
    .map((line) => line.replace(EMOJI, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 1)
}

/**
 * `innerText` suit le rendu, ce qui est exactement ce qu'on veut. Certains
 * environnements ne l'implémentent pas ; on retombe alors sur un parcours des
 * éléments de bloc, qui donne le même découpage.
 */
function rawLines(node: HTMLElement): string[] {
  if (typeof node.innerText === 'string') return node.innerText.split('\n')

  const lines: string[] = []
  const walk = (element: Element) => {
    const blockish = element.children.length > 0
    if (!blockish) {
      const text = element.textContent ?? ''
      if (text.trim()) lines.push(text)
      return
    }
    Array.from(element.children).forEach(walk)
  }
  walk(node)
  return lines
}

function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export class Narrator {
  private token = 0
  private timer: number | null = null
  private audio: HTMLAudioElement | null = null
  private listeners = new Set<(state: NarrationState) => void>()
  private state: NarrationState = 'idle'
  /** ×1 ou ×1,2. Préférence de confort : jamais enregistrée dans suspend_data. */
  rate = 1

  subscribe(listener: (state: NarrationState) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private setState(state: NarrationState) {
    if (this.state === state) return
    this.state = state
    this.listeners.forEach((fn) => fn(state))
  }

  get speaking(): boolean {
    return this.state === 'speaking'
  }

  /** Coupe tout : la voix, le fichier, et la file en attente — y compris en pleine pause. */
  stop() {
    this.token++
    if (this.timer !== null) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
    if (this.audio) {
      this.audio.pause()
      this.audio = null
    }
    if (speechAvailable()) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        /* certains navigateurs jettent si rien n'est en cours */
      }
    }
    this.setState('idle')
  }

  setRate(rate: number) {
    this.rate = rate
    // Un fichier en cours change de vitesse immédiatement ; la voix du navigateur,
    // elle, ne peut pas changer le débit d'un segment déjà lancé — seuls les
    // segments suivants en tiendront compte. C'est une limite de l'API.
    if (this.audio) this.audio.playbackRate = rate
  }

  /** Lit l'écran. `src` est tenté en premier ; tout échec bascule sur la voix. */
  speak(node: HTMLElement, lang: 'fr' | 'en', src?: string | null) {
    this.stop()
    const token = ++this.token
    this.setState('speaking')

    if (src) {
      const audio = new Audio(src)
      audio.playbackRate = this.rate
      this.audio = audio
      const fallback = () => {
        if (this.token !== token) return
        this.audio = null
        this.speakWithVoice(node, lang, token)
      }
      audio.addEventListener('error', fallback)
      audio.addEventListener('ended', () => {
        if (this.token === token) this.setState('idle')
      })
      audio.play().catch(fallback)
      return
    }

    this.speakWithVoice(node, lang, token)
  }

  private speakWithVoice(node: HTMLElement, lang: 'fr' | 'en', token: number) {
    const segments = segmentsFrom(node)
    if (!speechAvailable() || segments.length === 0) {
      this.setState('idle')
      return
    }

    const voiceLang = lang === 'fr' ? 'fr-FR' : 'en-US'
    const next = (index: number) => {
      if (this.token !== token) return
      if (index >= segments.length) {
        this.setState('idle')
        return
      }
      let utterance: SpeechSynthesisUtterance
      try {
        utterance = new SpeechSynthesisUtterance(segments[index])
      } catch {
        this.setState('idle')
        return
      }
      utterance.lang = voiceLang
      utterance.rate = this.rate
      const advance = () => {
        if (this.token !== token) return
        // La pause suit la vitesse : accélérer la voix sans accélérer les silences
        // donnerait un débit rapide entrecoupé des mêmes blancs.
        this.timer = window.setTimeout(() => next(index + 1), SEGMENT_PAUSE_MS / this.rate)
      }
      utterance.addEventListener('end', advance)
      utterance.addEventListener('error', advance)
      try {
        window.speechSynthesis.speak(utterance)
      } catch {
        advance()
      }
    }
    next(0)
  }
}
