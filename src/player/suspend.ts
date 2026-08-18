/**
 * Encodage compact de `cmi.suspend_data`.
 * La limite SCORM 1.2 est de 4 096 caractères : on n'écrit que des indices,
 * jamais de libellés.
 *
 *   v1.<écrans vus en base36>.<réponses>.<écran courant>
 *
 * « écrans vus » est un champ de bits (1 bit par écran) sérialisé en base 36.
 * « réponses » est une chaîne d'un caractère par question : `-` si sans réponse,
 * sinon l'indice de l'option choisie.
 */

export const SUSPEND_LIMIT = 4096
export const SUSPEND_WARN = 3500

export interface SuspendState {
  seen: boolean[]
  answers: (number | null)[]
  current: number
}

function bitsToBase36(bits: boolean[]): string {
  if (!bits.length) return '0'
  // Découpé en tranches de 20 bits : chaque tranche tient sans perte dans un entier.
  const chunks: string[] = []
  for (let i = 0; i < bits.length; i += 20) {
    let value = 0
    for (let b = 0; b < 20; b++) {
      if (bits[i + b]) value |= 1 << b
    }
    chunks.push(value.toString(36))
  }
  return chunks.join('-')
}

function base36ToBits(text: string, length: number): boolean[] {
  const bits: boolean[] = new Array(length).fill(false)
  const chunks = text.split('-')
  chunks.forEach((chunk, ci) => {
    const value = parseInt(chunk, 36) || 0
    for (let b = 0; b < 20; b++) {
      const index = ci * 20 + b
      if (index < length) bits[index] = (value & (1 << b)) !== 0
    }
  })
  return bits
}

export function encodeSuspend(state: SuspendState): string {
  const seen = bitsToBase36(state.seen)
  const answers = state.answers.map((a) => (a === null || a === undefined ? '-' : String(a))).join('')
  return `v1.${seen}.${answers}.${state.current.toString(36)}`
}

export function decodeSuspend(
  raw: string,
  screenCount: number,
  questionCount: number,
): SuspendState {
  const empty: SuspendState = {
    seen: new Array(screenCount).fill(false),
    answers: new Array(questionCount).fill(null),
    current: 0,
  }
  if (!raw || !raw.startsWith('v1.')) return empty

  const [, seenPart = '', answerPart = '', currentPart = '0'] = raw.split('.')
  const seen = base36ToBits(seenPart, screenCount)
  const answers: (number | null)[] = new Array(questionCount).fill(null)
  for (let i = 0; i < questionCount; i++) {
    const char = answerPart[i]
    if (char && char !== '-') {
      const value = Number(char)
      answers[i] = Number.isFinite(value) ? value : null
    }
  }
  const current = parseInt(currentPart, 36)
  return {
    seen,
    answers,
    current: Number.isFinite(current) && current >= 0 && current < screenCount ? current : 0,
  }
}

/** Taille estimée du suspend_data au pire (tous les écrans vus, toutes les questions répondues). */
export function estimateSuspendSize(screenCount: number, questionCount: number): number {
  return encodeSuspend({
    seen: new Array(screenCount).fill(true),
    answers: new Array(questionCount).fill(3),
    current: Math.max(0, screenCount - 1),
  }).length
}
