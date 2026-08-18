import type { Block, Course, Question } from '../lib/schema'

/** Un écran = une unité de navigation. Un bloc, une question, ou la synthèse finale. */
export type Screen =
  | { kind: 'block'; key: string; loopIndex: number; block: Block }
  | { kind: 'check'; key: string; loopIndex: number; question: Question; questionIndex: number }
  | { kind: 'summary'; key: string; loopIndex: number }

export function buildScreens(course: Course): Screen[] {
  const screens: Screen[] = []
  let questionIndex = 0
  course.loops.forEach((loop, loopIndex) => {
    loop.blocks.forEach((block, i) => {
      screens.push({ kind: 'block', key: `${loop.id}-b${i}`, loopIndex, block })
    })
    loop.check.questions.forEach((question) => {
      screens.push({ kind: 'check', key: question.id, loopIndex, question, questionIndex })
      questionIndex++
    })
  })
  screens.push({ kind: 'summary', key: 'summary', loopIndex: course.loops.length - 1 })
  return screens
}

export function allQuestions(course: Course): Question[] {
  return course.loops.flatMap((l) => l.check.questions)
}

/** `completed` quand tous les écrans ont été vus **et** tous les quiz répondus. */
export function isComplete(seen: boolean[], answers: (number | null)[]): boolean {
  return seen.every(Boolean) && answers.every((a) => a !== null && a !== undefined)
}

/** Score sur 100, transmis à titre informatif : il ne conditionne rien. */
export function computeScore(questions: Question[], answers: (number | null)[]): number {
  if (!questions.length) return 100
  const correct = questions.reduce(
    (n, q, i) => n + (answers[i] !== null && answers[i] === q.answer ? 1 : 0),
    0,
  )
  return Math.round((correct / questions.length) * 100)
}

export function progressRatio(seen: boolean[]): number {
  if (!seen.length) return 0
  return seen.filter(Boolean).length / seen.length
}
