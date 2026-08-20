import { useMemo, useState } from 'react'
import { DEFAULT_BRIEF, buildCreationPrompt, slugify, type CourseBrief } from '../lib/prompts'
import { migrate, parseCourse } from '../lib/schema'
import { store } from '../lib/store'
import { navigate } from '../app/useRoute'
import { download } from '../lib/package'
import { Button, Chip, CodeBlock, CopyButton, Field, Icon, SectionTitle } from './ui'

const STEPS = [
  { title: 'Cadrage', detail: 'public, prérequis, objectifs en verbes d’action, idées reçues à corriger' },
  { title: 'Plan', detail: '3 à 4 boucles, mécanique retenue pour chacune, répartition des questions' },
  { title: 'Validation', detail: 'vous lisez le plan et le corrigez avant que la rédaction ne démarre' },
  { title: 'Rédaction', detail: 'une boucle par appel, avec le contexte des boucles déjà écrites' },
  { title: 'Visuels', detail: 'un SVG par illustration, validé : viewBox, pas de script, palette du thème' },
  { title: 'Relecture', detail: 'jargon, progression, longueur des boucles, questions répondables' },
]

export function NewCourse() {
  const [brief, setBrief] = useState<CourseBrief>(DEFAULT_BRIEF)
  const [answer, setAnswer] = useState('')
  const [issues, setIssues] = useState<string[]>([])

  const slug = brief.slug || slugify(brief.subject) || 'nouvelle-formation'
  const prompt = useMemo(() => buildCreationPrompt({ ...brief, slug }), [brief, slug])
  const set = <K extends keyof CourseBrief>(key: K, value: CourseBrief[K]) =>
    setBrief((b) => ({ ...b, [key]: value }))

  const importAnswer = () => {
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(answer)
    } catch (error) {
      setIssues([`JSON illisible : ${(error as Error).message}`])
      return
    }
    const result = parseCourse(migrate(parsedJson))
    if (!result.ok) {
      setIssues(result.issues.map((i) => `${i.path} — ${i.message}`))
      return
    }
    store.save(result.course)
    navigate(`/f/${result.course.slug}`)
  }

  return (
    <div>
      <header className="mb-8 max-w-3xl">
        <p className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.2em] text-accent-ink">
          <span className="h-px w-6 bg-accent-ink" />
          Nouvelle formation
        </p>
        <h1 className="font-title text-[clamp(26px,4vw,38px)] font-bold leading-tight tracking-tight text-ink">
          Décrivez le sujet. L’atelier écrit la consigne.
        </h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
          Cette application ne rédige pas le cours : elle prépare une consigne complète — schéma,
          règles structurelles, consignes de rédaction, charte — que <strong className="text-ink">Claude Code</strong>{' '}
          exécute dans le dépôt. Le module produit est un simple <code className="text-accent-ink">course.json</code>,
          et il apparaît dans la galerie dès qu’il est écrit.
        </p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_1fr]">
        {/* ------------------------------------------------ formulaire */}
        <div className="min-w-0 space-y-5">
          <section className="surface p-6">
            <SectionTitle hint="Un formulaire court : tout le reste est déjà arbitré par le brief.">
              Le brief
            </SectionTitle>

            <div className="space-y-4">
              <Field
                label="Sujet"
                hint="Une phrase suffit. Plus vous êtes précis sur l’angle, plus le plan tombe juste."
              >
                <textarea
                  value={brief.subject}
                  onChange={(e) => set('subject', e.target.value)}
                  rows={4}
                  placeholder="ex. le Crédit d’Impôt Innovation : à quoi il sert, ce qui le distingue du CIR, et les erreurs de dossier les plus fréquentes"
                  className="field"
                />
              </Field>

              <Field label="Public visé">
                <input
                  value={brief.audience}
                  onChange={(e) => set('audience', e.target.value)}
                  className="field"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Langue">
                  <div className="flex gap-1 rounded-full border border-brand/10 bg-brand/[.03] p-1">
                    {(['fr', 'en'] as const).map((value) => (
                      <button
                        key={value}
                        onClick={() => set('lang', value)}
                        className={`flex-1 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition ${
                          brief.lang === value ? 'bg-accent-ink text-white' : 'text-ink-3 hover:text-ink'
                        }`}
                      >
                        {value === 'fr' ? 'Français' : 'English'}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Durée cible">
                  <div className="flex gap-1 rounded-full border border-brand/10 bg-brand/[.03] p-1">
                    {([5, 8, 12] as const).map((value) => (
                      <button
                        key={value}
                        onClick={() => set('minutes', value)}
                        className={`flex-1 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition ${
                          brief.minutes === value ? 'bg-accent-ink text-white' : 'text-ink-3 hover:text-ink'
                        }`}
                      >
                        {value} min
                      </button>
                    ))}
                  </div>
                </Field>
              </div>

              <Field label="Ton">
                <input value={brief.tone} onChange={(e) => set('tone', e.target.value)} className="field" />
              </Field>

              <Field label="Points à absolument couvrir" hint="Un par ligne. Facultatif.">
                <textarea
                  value={brief.mustCover}
                  onChange={(e) => set('mustCover', e.target.value)}
                  rows={3}
                  className="field"
                  placeholder={'la différence avec le CIR\nle plafond de dépenses'}
                />
              </Field>

              <Field
                label="Sources existantes"
                hint="Déposez le .pptx ou le .pdf dans le dossier sources/ du dépôt, puis nommez-le ici : Claude Code le lira."
              >
                <input
                  value={brief.sources}
                  onChange={(e) => set('sources', e.target.value)}
                  className="field"
                  placeholder="sources/CII_2026.pptx"
                />
              </Field>

              <Field label="Nom du fichier" hint={`src/content/courses/${slug}.json`}>
                <input
                  value={brief.slug}
                  onChange={(e) => set('slug', slugify(e.target.value))}
                  className="field font-mono text-[13px]"
                  placeholder={slugify(brief.subject) || 'nouvelle-formation'}
                />
              </Field>

              <button
                onClick={() => set('reviewPlanFirst', !brief.reviewPlanFirst)}
                className="flex w-full items-start gap-3 rounded-xl border border-brand/10 bg-brand/[.03] p-4 text-left transition hover:bg-brand/[.06]"
              >
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${
                    brief.reviewPlanFirst ? 'border-accent bg-accent-ink text-white' : 'border-brand/25 text-transparent'
                  }`}
                >
                  <Icon name="check" size={13} />
                </span>
                <span>
                  <span className="block text-[13.5px] font-semibold text-ink">
                    Faire valider le plan avant la rédaction
                  </span>
                  <span className="mt-1 block text-[12.5px] leading-relaxed text-ink-3">
                    Claude Code présente d’abord le cadrage et le plan, puis attend votre accord.
                    C’est le point de contrôle le plus rentable du pipeline.
                  </span>
                </span>
              </button>
            </div>
          </section>

          <section className="surface p-6">
            <SectionTitle hint="Les six étapes que la consigne demande à Claude Code de suivre.">
              Le pipeline
            </SectionTitle>
            <ol className="space-y-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-3">
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-bold ${
                      i === 2 && brief.reviewPlanFirst
                        ? 'bg-accent-ink text-white'
                        : 'border border-brand/10 text-ink-3'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[13px] font-semibold text-ink">{step.title}</span>
                    <span className="block text-[12.5px] leading-relaxed text-ink-3">{step.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ------------------------------------------------ consigne */}
        <div className="min-w-0 space-y-5">
          <section className="surface p-6">
            <div className="mb-4 flex flex-wrap items-start gap-3">
              <div className="flex-1">
                <SectionTitle hint="Collez ce texte dans Claude Code, ouvert à la racine du dépôt. Il écrira le fichier, puis lancera les tests.">
                  <span className="inline-flex items-center gap-2">
                    <Icon name="sparkles" size={18} />
                    Consigne pour Claude Code
                  </span>
                </SectionTitle>
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={prompt} label="Copier la consigne" variant="primary" size="md" />
                <Button
                  icon="download"
                  onClick={() =>
                    download(new Blob([prompt], { type: 'text/plain' }), `${slug}-consigne.txt`)
                  }
                >
                  .txt
                </Button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-1.5">
              <Chip tone="accent">{slug}.json</Chip>
              <Chip>{brief.minutes} min</Chip>
              <Chip>{brief.lang.toUpperCase()}</Chip>
              <Chip>{brief.audience}</Chip>
              {brief.reviewPlanFirst && <Chip tone="ok">plan validé avant rédaction</Chip>}
            </div>

            <CodeBlock text={prompt} maxHeight={620} />
          </section>

          <section className="surface p-6">
            <SectionTitle hint="Si Claude Code a écrit le fichier dans le dépôt, la formation apparaît toute seule après un rechargement. Ce champ sert au cas où vous récupérez le JSON autrement.">
              <span className="inline-flex items-center gap-2">
                <Icon name="upload" size={18} />
                Coller le JSON reçu
              </span>
            </SectionTitle>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={6}
              spellCheck={false}
              placeholder='{ "schemaVersion": 1, "slug": "…", … }'
              className="field font-mono text-[12px]"
            />
            {issues.length > 0 && (
              <div className="mt-4 rounded-xl border border-ko/40 bg-ko/[.08] p-4">
                <p className="mb-2 font-title text-[13px] font-semibold text-ko">
                  {issues.length} point{issues.length > 1 ? 's' : ''} à corriger
                </p>
                <ul className="space-y-1 text-[12.5px] text-ink-2">
                  {issues.slice(0, 10).map((issue, i) => (
                    <li key={i}>· {issue}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-4 flex justify-end">
              <Button variant="primary" icon="check" onClick={importAnswer} disabled={!answer.trim()}>
                Ajouter à la galerie
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
