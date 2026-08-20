import { useMemo, useState } from 'react'
import type { Course } from '../lib/schema'
import { BLOCK_LABELS, parseCourse } from '../lib/schema'
import { buildModificationPrompt } from '../lib/prompts'
import { Button, Chip, CodeBlock, CopyButton, Icon, Modal, SectionTitle } from './ui'

type Path = (string | number)[]

function setIn<T>(target: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T
  const [head, ...rest] = path
  if (Array.isArray(target)) {
    const copy = [...target] as unknown as T & unknown[]
    copy[head as number] = setIn(copy[head as number], rest, value)
    return copy as T
  }
  const copy = { ...(target as object) } as Record<string | number, unknown>
  copy[head] = setIn(copy[head], rest, value)
  return copy as T
}

function getIn(target: unknown, path: Path): unknown {
  return path.reduce<unknown>((node, key) => (node as Record<string, unknown>)?.[key], target)
}

/* --------------------------------------------------------------- champs */

function TextField({
  label,
  path,
  course,
  onChange,
  rows,
  mono,
}: {
  label: string
  path: Path
  course: Course
  onChange: (path: Path, value: string) => void
  rows?: number
  mono?: boolean
}) {
  const value = String(getIn(course, path) ?? '')
  const shared = {
    value,
    onChange: (e: { target: { value: string } }) => onChange(path, e.target.value),
    className: `field ${mono ? 'font-mono text-[12px]' : ''}`,
    spellCheck: !mono,
  }
  return (
    <label className="block">
      <span className="label">{label}</span>
      {rows ? <textarea rows={rows} {...shared} /> : <input type="text" {...shared} />}
    </label>
  )
}

function BlockFields({
  loopIndex,
  blockIndex,
  course,
  onChange,
}: {
  loopIndex: number
  blockIndex: number
  course: Course
  onChange: (path: Path, value: string) => void
}) {
  const base: Path = ['loops', loopIndex, 'blocks', blockIndex]
  const block = course.loops[loopIndex].blocks[blockIndex]
  const field = (label: string, sub: Path, rows?: number) => (
    <TextField
      key={sub.join('.')}
      label={label}
      path={[...base, ...sub]}
      course={course}
      onChange={onChange}
      rows={rows}
    />
  )

  switch (block.type) {
    case 'hero':
      return (
        <div className="space-y-4">
          {field('Titre', ['title'])}
          {field('Accroche', ['tagline'], 3)}
          {block.figures.map((_, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-[120px_1fr]">
              {field(`Chiffre ${i + 1}`, ['figures', i, 'value'])}
              {field('Légende', ['figures', i, 'label'])}
            </div>
          ))}
        </div>
      )
    case 'narrative':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {block.body.map((_, i) => field(`Paragraphe ${i + 1} (90 mots max)`, ['body', i], 4))}
          {block.callout && (
            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
              {field('Étiquette de l’encadré', ['callout', 'label'])}
              {field('Texte de l’encadré', ['callout', 'text'], 3)}
            </div>
          )}
        </div>
      )
    case 'hotspots':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {field('Consigne', ['hint'])}
          {block.points.map((_, i) => (
            <div key={i} className="surface space-y-3 p-4">
              <p className="label mb-0">Point {i + 1}</p>
              {field('Libellé', ['points', i, 'label'])}
              {field('Explication', ['points', i, 'text'], 3)}
            </div>
          ))}
        </div>
      )
    case 'slider-sim':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {block.intro !== undefined && field('Introduction', ['intro'], 2)}
          {field('Libellé du curseur', ['param', 'label'])}
          {block.stages.map((stage, i) => (
            <div key={i} className="surface space-y-3 p-4">
              <p className="label mb-0">
                Palier {i + 1} — jusqu’à {stage.upTo}
              </p>
              {Object.keys(stage.readouts).map((key) =>
                field(key, ['stages', i, 'readouts', key], 2),
              )}
            </div>
          ))}
        </div>
      )
    case 'branching':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {field('Situation', ['situation'], 4)}
          {block.choices.map((choice, i) => (
            <div key={i} className="surface space-y-3 p-4">
              <p className="label mb-0">
                Choix {i + 1} · {choice.quality}
              </p>
              {field('Intitulé', ['choices', i, 'label'], 2)}
              {field('Conséquence', ['choices', i, 'outcome'], 3)}
            </div>
          ))}
          {field('Débriefing', ['debrief'], 3)}
        </div>
      )
    case 'sorting':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {field('Consigne', ['instructions'], 2)}
          {block.buckets.map((_, i) => field(`Catégorie ${i + 1}`, ['buckets', i, 'label']))}
          {block.items.map((_, i) => (
            <div key={i} className="surface space-y-3 p-4">
              <p className="label mb-0">Item {i + 1}</p>
              {field('Texte', ['items', i, 'text'], 2)}
              {field('Retour', ['items', i, 'feedback'], 2)}
            </div>
          ))}
        </div>
      )
    case 'keypoints':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {block.points.map((point, i) =>
            typeof point === 'string'
              ? field(`Point ${i + 1}`, ['points', i], 2)
              : field(`Point ${i + 1}`, ['points', i, 'text'], 2),
          )}
        </div>
      )
    case 'video':
      return (
        <div className="space-y-4">
          {field('Titre de l’écran', ['heading'])}
          {field('Légende', ['caption'], 2)}
          {field('Identifiant de la vidéo', ['videoId'])}
          <p className="rounded-xl border border-accent-ink/25 bg-accent/[.06] px-4 py-3 text-[12.5px] leading-relaxed text-ink-2">
            Cet écran charge une vidéo depuis un service externe : c’est la seule
            ressource distante autorisée dans un paquet, et il lui faut un accès internet.
          </p>
        </div>
      )
  }
}

function QuestionFields({
  loopIndex,
  questionIndex,
  course,
  onChange,
}: {
  loopIndex: number
  questionIndex: number
  course: Course
  onChange: (path: Path, value: string) => void
}) {
  const base: Path = ['loops', loopIndex, 'check', 'questions', questionIndex]
  const question = course.loops[loopIndex].check.questions[questionIndex]
  const field = (label: string, sub: Path, rows?: number) => (
    <TextField label={label} path={[...base, ...sub]} course={course} onChange={onChange} rows={rows} />
  )
  return (
    <div className="space-y-4">
      {field('Question', ['text'], 3)}
      {question.options.map((_, i) => (
        <div key={i} className="flex items-end gap-3">
          <div className="flex-1">{field(`Option ${'ABCD'[i]}`, ['options', i], 2)}</div>
          <span
            className={`mb-2.5 shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
              question.answer === i ? 'border-ok/50 bg-ok/10 text-ok' : 'border-brand/10 text-ink-3'
            }`}
          >
            {question.answer === i ? 'bonne réponse' : '—'}
          </span>
        </div>
      ))}
      {field('Explication (bonne comme mauvaise réponse)', ['why'], 3)}
      {question.confidence && (
        <div className="surface space-y-3 p-4">
          <p className="label mb-0">Question de confiance</p>
          {field('Formulation', ['confidence', 'prompt'], 2)}
          <div className="grid gap-3 sm:grid-cols-2">
            {field('Réponse 1', ['confidence', 'options', 0])}
            {field('Réponse 2', ['confidence', 'options', 1])}
          </div>
        </div>
      )}
    </div>
  )
}

/* --------------------------------------------------------------- éditeur */

type Selection = { kind: 'block'; loop: number; block: number } | { kind: 'question'; loop: number; question: number }

export function Editor({
  course,
  onChange,
  onSave,
  dirty,
}: {
  course: Course
  onChange: (next: Course) => void
  onSave: () => void
  dirty: boolean
}) {
  const [selection, setSelection] = useState<Selection>({ kind: 'block', loop: 0, block: 0 })
  const [askOpen, setAskOpen] = useState(false)
  const [request, setRequest] = useState('')

  const issues = useMemo(() => {
    const result = parseCourse(course)
    return result.ok ? [] : result.issues
  }, [course])

  const update = (path: Path, value: string) => onChange(setIn(course, path, value))

  const selectedTitle =
    selection.kind === 'block'
      ? BLOCK_LABELS[course.loops[selection.loop].blocks[selection.block].type]
      : `Question ${selection.question + 1}`

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      {/* --- arborescence des blocs */}
      <aside className="surface h-fit overflow-hidden lg:sticky lg:top-24">
        <div className="border-b border-brand/10 px-4 py-3">
          <p className="label mb-0">Arborescence</p>
        </div>
        <div className="max-h-[62vh] overflow-y-auto p-2">
          {course.loops.map((loop, li) => (
            <div key={loop.id} className="mb-2">
              <p className="px-2.5 py-2 font-title text-[12.5px] font-semibold text-ink-2">
                <span className="mr-2 text-accent-ink">{li + 1}</span>
                {loop.title}
              </p>
              <ul className="space-y-0.5">
                {loop.blocks.map((block, bi) => {
                  const active =
                    selection.kind === 'block' && selection.loop === li && selection.block === bi
                  return (
                    <li key={bi}>
                      <button
                        onClick={() => setSelection({ kind: 'block', loop: li, block: bi })}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${
                          active ? 'bg-accent/15 text-accent-ink-ink' : 'text-ink-3 hover:bg-brand/[.05] hover:text-ink-2'
                        }`}
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                        {BLOCK_LABELS[block.type]}
                      </button>
                    </li>
                  )
                })}
                {loop.check.questions.map((question, qi) => {
                  const active =
                    selection.kind === 'question' && selection.loop === li && selection.question === qi
                  return (
                    <li key={question.id}>
                      <button
                        onClick={() => setSelection({ kind: 'question', loop: li, question: qi })}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${
                          active ? 'bg-accent/15 text-accent-ink-ink' : 'text-ink-3 hover:bg-brand/[.05] hover:text-ink-2'
                        }`}
                      >
                        <Icon name="check" size={13} />
                        Quiz — {question.id}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </aside>

      {/* --- édition du bloc sélectionné */}
      <div className="min-w-0">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div>
            <p className="label mb-0.5">
              Séquence {selection.loop + 1} · {course.loops[selection.loop].title}
            </p>
            <h3 className="font-title text-[17px] font-semibold text-ink">{selectedTitle}</h3>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {dirty && <Chip tone="accent">modifications non enregistrées</Chip>}
            {issues.length > 0 && <Chip tone="ko">{issues.length} erreur(s) de schéma</Chip>}
            <Button icon="sparkles" onClick={() => setAskOpen(true)}>
              Demander une modification
            </Button>
            <Button variant="primary" icon="check" onClick={onSave} disabled={!dirty || issues.length > 0}>
              Enregistrer
            </Button>
          </div>
        </div>

        {issues.length > 0 && (
          <div className="mb-5 rounded-xl border border-ko/40 bg-ko/[.08] p-4">
            <p className="mb-2 font-title text-[13px] font-semibold text-ko">
              Le schéma n’est plus respecté — l’enregistrement est bloqué
            </p>
            <ul className="space-y-1 text-[12.5px] text-ink-2">
              {issues.slice(0, 8).map((issue, i) => (
                <li key={i}>
                  · <span className="font-mono text-[11.5px] text-ink-3">{issue.path}</span> —{' '}
                  {issue.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="surface p-6">
          {selection.kind === 'block' ? (
            <BlockFields
              loopIndex={selection.loop}
              blockIndex={selection.block}
              course={course}
              onChange={update}
            />
          ) : (
            <QuestionFields
              loopIndex={selection.loop}
              questionIndex={selection.question}
              course={course}
              onChange={update}
            />
          )}
        </div>

        <div className="surface mt-5 p-6">
          <SectionTitle hint="Les retouches de texte se font ci-dessus. Pour un changement de fond — un exemple à ajouter, une boucle à rendre plus concrète — l’atelier prépare la consigne exacte à donner à Claude Code.">
            Relancer l’IA sur ce cours
          </SectionTitle>
          <textarea
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            rows={3}
            placeholder="ex. rends la séquence 2 plus concrète, ajoute un exemple chiffré sur une PME de 30 personnes"
            className="field"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton
              value={buildModificationPrompt(course, request)}
              label="Copier la consigne de modification"
              variant="primary"
              size="md"
            />
            <Button onClick={() => setAskOpen(true)}>Voir la consigne</Button>
          </div>
        </div>
      </div>

      <Modal open={askOpen} onClose={() => setAskOpen(false)} title="Consigne pour Claude Code" wide>
        <p className="mb-4 text-[13.5px] leading-relaxed text-ink-2">
          Collez ce texte dans Claude Code, à la racine du dépôt. Il modifiera
          <code className="mx-1 text-accent-ink">src/content/courses/{course.slug}.json</code>
          puis relancera les tests.
        </p>
        <CodeBlock text={buildModificationPrompt(course, request)} maxHeight={460} />
        <div className="mt-4 flex justify-end">
          <CopyButton value={buildModificationPrompt(course, request)} label="Copier la consigne" variant="primary" size="md" />
        </div>
      </Modal>
    </div>
  )
}
