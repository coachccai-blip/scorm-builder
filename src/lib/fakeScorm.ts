import type { Scorm12Api } from '../player/scorm'

/**
 * Fausse API SCORM 1.2, installée sur `window` pendant l'aperçu.
 * Le player la trouve exactement comme il trouverait celle d'un LMS,
 * et le panneau latéral montre en direct ce qui remonterait réellement.
 */

export interface ScormCall {
  n: number
  at: number
  method: 'LMSInitialize' | 'LMSSetValue' | 'LMSGetValue' | 'LMSCommit' | 'LMSFinish'
  key?: string
  value?: string
  result: string
}

export class FakeScormApi implements Scorm12Api {
  private data: Record<string, string> = {
    'cmi.core.lesson_status': 'not attempted',
    'cmi.core.lesson_location': '',
    'cmi.core.score.raw': '',
    'cmi.core.exit': '',
    'cmi.suspend_data': '',
    'cmi.core.student_name': 'Démo, Aperçu',
  }
  private calls: ScormCall[] = []
  private counter = 0
  private listeners = new Set<() => void>()

  private log(call: Omit<ScormCall, 'n' | 'at'>) {
    this.calls = [...this.calls, { ...call, n: ++this.counter, at: Date.now() }].slice(-400)
    this.listeners.forEach((fn) => fn())
  }

  LMSInitialize(): string {
    this.log({ method: 'LMSInitialize', result: 'true' })
    return 'true'
  }
  LMSFinish(): string {
    this.log({ method: 'LMSFinish', result: 'true' })
    return 'true'
  }
  LMSGetValue(key: string): string {
    const value = this.data[key] ?? ''
    this.log({ method: 'LMSGetValue', key, value, result: value })
    return value
  }
  LMSSetValue(key: string, value: string): string {
    this.data[key] = value
    this.log({ method: 'LMSSetValue', key, value, result: 'true' })
    return 'true'
  }
  LMSCommit(): string {
    this.log({ method: 'LMSCommit', result: 'true' })
    return 'true'
  }
  LMSGetLastError(): string {
    return '0'
  }
  LMSGetErrorString(): string {
    return 'No error'
  }
  LMSGetDiagnostic(): string {
    return ''
  }

  getCalls(): ScormCall[] {
    return this.calls
  }
  getData(): Record<string, string> {
    return this.data
  }
  reset() {
    this.data = {
      'cmi.core.lesson_status': 'not attempted',
      'cmi.core.lesson_location': '',
      'cmi.core.score.raw': '',
      'cmi.core.exit': '',
      'cmi.suspend_data': '',
      'cmi.core.student_name': 'Démo, Aperçu',
    }
    this.calls = []
    this.counter = 0
    this.listeners.forEach((fn) => fn())
  }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}
