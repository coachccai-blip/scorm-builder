import { useEffect, useMemo, useState } from 'react'
import type { Course } from '../lib/schema'
import { store } from '../lib/store'
import { navigate } from '../app/useRoute'
import { buildScormPackage, download, downloadJson } from '../lib/package'
import { questionCount, blockCount, formatDate } from '../lib/thumbnail'
import { LmsPreview } from './LmsPreview'
import { Editor } from './Editor'
import { Deliverables } from './Deliverables'
import { ChecksPanel } from './ChecksPanel'
import { Button, Chip, Empty, Icon } from './ui'

const TABS = [
  { key: 'apercu', label: 'Aperçu LMS', icon: 'play' },
  { key: 'editeur', label: 'Éditeur', icon: 'edit' },
  { key: 'livrables', label: 'Livrables', icon: 'image' },
  { key: 'controles', label: 'Contrôles', icon: 'shield' },
] as const

export function CourseView({ slug, tab }: { slug: string; tab?: string }) {
  const entry = store.get(slug)
  const [draft, setDraft] = useState<Course | null>(entry?.course ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const active = TABS.find((t) => t.key === tab)?.key ?? 'apercu'

  // Un changement de formation réinitialise le brouillon.
  useEffect(() => {
    setDraft(store.get(slug)?.course ?? null)
  }, [slug])

  const dirty = useMemo(
    () => (draft && entry ? JSON.stringify(draft) !== JSON.stringify(entry.course) : false),
    [draft, entry],
  )

  if (!entry || !draft) {
    return (
      <Empty title="Formation introuvable" icon="search">
        Cette formation n’existe pas (ou plus) dans l’archive.{' '}
        <button onClick={() => navigate('/')} className="text-accent-ink underline">
          Revenir à la galerie
        </button>
        .
      </Empty>
    )
  }

  const course = draft

  const exportScorm = async () => {
    setBusy(true)
    setError(null)
    try {
      const result = await buildScormPackage(course)
      download(result.blob, result.filename)
    } catch (err) {
      setError((err as Error).message)
      navigate(`/f/${slug}?onglet=controles`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        onClick={() => navigate('/')}
        className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-ink-3 transition hover:text-ink"
      >
        <Icon name="back" size={16} />
        Galerie
      </button>

      <header className="mb-7 flex flex-wrap items-start gap-6">
        <div className="min-w-[280px] flex-1">
          <div className="mb-3 flex flex-wrap gap-1.5">
            <Chip tone="accent">{course.lang === 'fr' ? 'Français' : 'English'}</Chip>
            <Chip>{course.estimatedMinutes} minutes</Chip>
            <Chip>{course.loops.length} séquences</Chip>
            <Chip>{blockCount(course)} écrans</Chip>
            <Chip>{questionCount(course)} questions</Chip>
            {entry.origin !== 'repo' && (
              <Chip tone={entry.origin === 'local' ? 'default' : 'ok'}>
                {entry.origin === 'local' ? 'formation locale' : 'retouchée localement'}
              </Chip>
            )}
          </div>
          <h1 className="font-title text-[clamp(24px,3.6vw,34px)] font-bold leading-tight tracking-tight text-ink">
            {course.title}
          </h1>
          <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-ink-2">{course.subtitle}</p>
          <p className="mt-3 text-[12px] text-ink-3">
            {course.audience} · créée le {formatDate(course.createdAt, course.lang)}
            {course.updatedAt && ` · modifiée le ${formatDate(course.updatedAt, course.lang)}`} ·{' '}
            <code className="text-ink-3">src/content/courses/{course.slug}.json</code>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon="download" onClick={exportScorm} disabled={busy}>
            {busy ? 'Construction…' : 'Exporter le SCORM'}
          </Button>
          <Button icon="doc" onClick={() => downloadJson(course)}>
            Exporter le JSON
          </Button>
          <Button
            icon="duplicate"
            onClick={() => {
              const copy = store.duplicate(course.slug)
              if (copy) navigate(`/f/${copy.slug}`)
            }}
          >
            Dupliquer
          </Button>
        </div>
      </header>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-ko/40 bg-ko/[.08] p-4 text-[13px] text-ink-2">
          <span className="text-ko">
            <Icon name="warning" size={18} />
          </span>
          <span>{error}</span>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-1 border-b border-brand/10">
        {TABS.map((item) => (
          <button
            key={item.key}
            onClick={() => navigate(`/f/${slug}?onglet=${item.key}`)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 font-title text-[13.5px] font-semibold transition ${
              active === item.key
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-3 hover:text-ink-2'
            }`}
          >
            <Icon name={item.icon} size={16} />
            {item.label}
            {item.key === 'editeur' && dirty && <span className="h-1.5 w-1.5 rounded-full bg-accent-ink" />}
          </button>
        ))}
      </div>

      {active === 'apercu' && <LmsPreview course={course} />}
      {active === 'editeur' && (
        <Editor
          course={course}
          onChange={setDraft}
          dirty={dirty}
          onSave={() => {
            store.save(course)
            setDraft(store.get(course.slug)?.course ?? course)
          }}
        />
      )}
      {active === 'livrables' && <Deliverables course={course} />}
      {active === 'controles' && <ChecksPanel course={course} />}
    </div>
  )
}
