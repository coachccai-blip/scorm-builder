/**
 * Wrapper SCORM 1.2.
 * Cherche `window.API` en remontant `parent` puis `opener` (12 niveaux au maximum),
 * et bascule silencieusement en mode « sans suivi » hors LMS pour que l'aperçu,
 * les tests et une ouverture en local fonctionnent à l'identique.
 */

export interface Scorm12Api {
  LMSInitialize(arg: string): string
  LMSFinish(arg: string): string
  LMSGetValue(key: string): string
  LMSSetValue(key: string, value: string): string
  LMSCommit(arg: string): string
  LMSGetLastError(): string
  LMSGetErrorString(code: string): string
  LMSGetDiagnostic(code: string): string
}

const MAX_DEPTH = 12

function scanWindow(start: Window | null): Scorm12Api | null {
  let win = start
  let depth = 0
  while (win && depth < MAX_DEPTH) {
    try {
      const candidate = (win as unknown as { API?: Scorm12Api }).API
      if (candidate) return candidate
    } catch {
      // Cross-origin : on ne peut pas inspecter plus haut, on s'arrête proprement.
      return null
    }
    if (win.parent === win) break
    win = win.parent
    depth++
  }
  return null
}

export function findApi(): Scorm12Api | null {
  const direct = scanWindow(window)
  if (direct) return direct
  try {
    if (window.opener) return scanWindow(window.opener as Window)
  } catch {
    /* opener inaccessible : mode sans suivi */
  }
  return null
}

export class ScormBridge {
  private api: Scorm12Api | null = null
  private started = false
  private finished = false

  /** true quand un vrai LMS répond ; false en mode sans suivi. */
  get connected(): boolean {
    return this.api !== null
  }

  initialize(): boolean {
    this.api = findApi()
    if (!this.api) return false
    this.started = this.api.LMSInitialize('') === 'true'
    return this.started
  }

  get(key: string): string {
    if (!this.api || !this.started) return ''
    try {
      return this.api.LMSGetValue(key)
    } catch {
      return ''
    }
  }

  set(key: string, value: string): void {
    if (!this.api || !this.started || this.finished) return
    try {
      this.api.LMSSetValue(key, value)
    } catch {
      /* un LMS qui refuse une clé ne doit jamais casser le module */
    }
  }

  commit(): void {
    if (!this.api || !this.started || this.finished) return
    try {
      this.api.LMSCommit('')
    } catch {
      /* idem */
    }
  }

  finish(): void {
    if (!this.api || !this.started || this.finished) return
    try {
      this.api.LMSFinish('')
    } finally {
      this.finished = true
    }
  }
}
