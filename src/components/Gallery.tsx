import { useMemo, useState } from 'react'
import type { Entry } from '../lib/store'
import { store } from '../lib/store'
import { navigate } from '../app/useRoute'
import { buildScormPackage, download, downloadJson } from '../lib/package'
import { courseThumbnail, formatDate, questionCount } from '../lib/thumbnail'
import { migrate, parseCourse } from '../lib/schema'
import { Button, Chip, CopyButton, Empty, Icon, Modal, Thumbnail } from './ui'

function CourseCard({ entry, onExport }: { entry: Entry; onExport: (slug: string) => void }) {
  const { course, origin } = entry
  const thumb = useMemo(() => courseThumbnail(course), [course])
  const open = () => navigate(`/f/${course.slug}`)

  return (
    <article className="surface surface-hover group flex flex-col overflow-hidden">
      <button
        onClick={open}
        className="relative block h-44 w-full overflow-hidden border-b border-brand/10 bg-gradient-to-br from-bg-2 to-white text-left"
        aria-label={`Ouvrir ${course.title}`}
      >
        <div className="absolute inset-0 transition duration-500 group-hover:scale-[1.04]">
          <Thumbnail svg={thumb} accent={course.slug} />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white/95 to-transparent" />
        <div className="absolute left-4 top-4 flex gap-1.5">
          <Chip tone="accent">{course.lang === 'fr' ? 'FR' : 'EN'}</Chip>
          {origin !== 'repo' && (
            <Chip tone={origin === 'local' ? 'default' : 'ok'}>
              {origin === 'local' ? 'locale' : 'modifiée'}
            </Chip>
          )}
        </div>
      </button>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-title text-[16.5px] font-semibold leading-snug text-ink">
          <button onClick={open} className="text-left transition hover:text-accent-ink-ink">
            {course.title}
          </button>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-3">{course.subtitle}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <Chip>{course.estimatedMinutes} min</Chip>
          <Chip>{course.loops.length} séquences</Chip>
          <Chip>{questionCount(course)} questions</Chip>
        </div>

        <p className="mt-3 text-[11.5px] text-ink-3">
          {course.audience} · {formatDate(course.updatedAt ?? course.createdAt, course.lang)}
        </p>

        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          <Button variant="primary" icon="play" size="sm" onClick={open}>
            Ouvrir
          </Button>
          <Button icon="download" size="sm" onClick={() => onExport(course.slug)}>
            SCORM
          </Button>
          <Button icon="doc" size="sm" onClick={() => downloadJson(course)} title="Exporter le JSON">
            JSON
          </Button>
          <Button
            icon="duplicate"
            size="sm"
            title="Dupliquer"
            onClick={() => {
              const copy = store.duplicate(course.slug)
              if (copy) navigate(`/f/${copy.slug}`)
            }}
          >
            <span className="sr-only">Dupliquer</span>
          </Button>
          {origin !== 'repo' && (
            <Button
              icon={origin === 'local' ? 'trash' : 'reset'}
              size="sm"
              variant="danger"
              title={origin === 'local' ? 'Supprimer' : 'Revenir à la version du dépôt'}
              onClick={() => {
                const message =
                  origin === 'local'
                    ? `Supprimer définitivement « ${course.title} » ? Le JSON n’est stocké que dans ce navigateur.`
                    : `Annuler les retouches locales de « ${course.title} » et revenir à la version du dépôt ?`
                if (confirm(message)) store.remove(course.slug)
              }}
            >
              <span className="sr-only">{origin === 'local' ? 'Supprimer' : 'Réinitialiser'}</span>
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [raw, setRaw] = useState('')
  const [issues, setIssues] = useState<string[]>([])

  const apply = (text: string) => {
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(text)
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
    onClose()
    navigate(`/f/${result.course.slug}`)
  }

  return (
    <Modal open={open} onClose={onClose} title="Importer une formation" wide>
      <p className="mb-4 text-[13.5px] leading-relaxed text-ink-2">
        Collez ici le <code className="text-accent-ink">course.json</code> produit par Claude Code, ou
        déposez le fichier. Il est validé avant d’entrer dans la galerie — s’il ne respecte pas le
        schéma, vous verrez exactement ce qui cloche.
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="cursor-pointer">
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const text = await file.text()
              setRaw(text)
              apply(text)
            }}
          />
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/10 px-5 py-2.5 font-title text-[13.5px] font-semibold text-ink-2 transition hover:bg-brand/[.06] hover:text-ink">
            <Icon name="upload" size={17} />
            Choisir un fichier
          </span>
        </label>
        <span className="text-[12px] text-ink-3">ou collez le contenu ci-dessous</span>
      </div>

      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        rows={12}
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
            {issues.slice(0, 12).map((issue, i) => (
              <li key={i}>· {issue}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Annuler</Button>
        <Button variant="primary" icon="check" onClick={() => apply(raw)} disabled={!raw.trim()}>
          Ajouter à la galerie
        </Button>
      </div>
    </Modal>
  )
}

export function Gallery({ entries }: { entries: Entry[] }) {
  const [query, setQuery] = useState('')
  const [lang, setLang] = useState<'all' | 'fr' | 'en'>('all')
  const [importing, setImporting] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return entries.filter(({ course }) => {
      if (lang !== 'all' && course.lang !== lang) return false
      if (!needle) return true
      return [course.title, course.subtitle, course.audience, ...course.tags, ...course.objectives]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [entries, query, lang])

  const exportScorm = async (slug: string) => {
    const entry = entries.find((e) => e.course.slug === slug)
    if (!entry) return
    setBusy(slug)
    setError(null)
    try {
      const result = await buildScormPackage(entry.course)
      download(result.blob, result.filename)
    } catch (err) {
      setError(
        `${entry.course.title} — ${(err as Error).message}. Ouvrez la formation, onglet « Contrôles », pour le détail.`,
      )
    } finally {
      setBusy(null)
    }
  }

  const totalMinutes = entries.reduce((n, e) => n + e.course.estimatedMinutes, 0)

  return (
    <div>
      <section className="mb-9">
        <p className="mb-3 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.2em] text-accent-ink">
          <span className="h-px w-6 bg-accent-ink" />
          Micro-elearning SCORM 1.2
        </p>
        <h1 className="max-w-3xl font-title text-[clamp(30px,5vw,46px)] font-bold leading-[1.08] tracking-tight text-ink">
          Vos formations, prêtes à importer dans 360Learning.
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-2">
          Chaque module vit ici sous forme d’un <strong className="text-ink">course.json</strong> validé.
          Le paquet SCORM est reconstruit à la demande, avec le player courant : améliorer le player
          améliore rétroactivement toutes les formations déjà archivées.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <Chip tone="accent">{entries.length} formations archivées</Chip>
          <Chip>{totalMinutes} minutes de contenu</Chip>
          <Chip>{entries.filter((e) => e.origin !== 'repo').length} retouchées localement</Chip>
        </div>
      </section>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3">
            <Icon name="search" size={17} />
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un sujet, un public, un objectif…"
            className="field pl-11"
            aria-label="Rechercher une formation"
          />
        </div>

        <div className="flex items-center gap-1 rounded-full border border-brand/10 bg-brand/[.03] p-1">
          {(['all', 'fr', 'en'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setLang(value)}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                lang === value ? 'bg-accent-ink text-white' : 'text-ink-3 hover:text-ink'
              }`}
            >
              {value === 'all' ? 'Toutes' : value.toUpperCase()}
            </button>
          ))}
        </div>

        <Button icon="upload" onClick={() => setImporting(true)}>
          Importer un JSON
        </Button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-ko/40 bg-ko/[.08] p-4 text-[13px] text-ink-2">
          <span className="text-ko">
            <Icon name="warning" size={18} />
          </span>
          <span>{error}</span>
        </div>
      )}

      {busy && (
        <div className="mb-6 rounded-xl border border-accent-ink/30 bg-accent/[.07] p-4 text-[13px] text-ink-2">
          Construction du paquet SCORM de <strong className="text-ink">{busy}</strong>…
        </div>
      )}

      {filtered.length === 0 ? (
        <Empty title="Aucune formation ne correspond" icon="search">
          Modifiez votre recherche, ou lancez une nouvelle formation : l’atelier prépare la consigne
          complète à donner à Claude Code.
        </Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((entry) => (
            <CourseCard key={entry.course.slug} entry={entry} onExport={exportScorm} />
          ))}
        </div>
      )}

      <section className="surface mt-10 flex flex-wrap items-center gap-5 p-6">
        <div className="flex-1">
          <h2 className="font-title text-[16px] font-semibold text-ink">
            Une formation manque à la galerie ?
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-3">
            Décrivez le sujet : l’atelier écrit la consigne complète — schéma, règles structurelles,
            consignes de rédaction — que Claude Code exécutera pour déposer le nouveau
            <code className="mx-1 text-accent-ink">course.json</code> dans le dépôt.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton
            value="Ajoute une formation à l’atelier SCORM : lis src/content/courses/cir-decouverte.json comme référence, puis écris un nouveau course.json sur le sujet de mon choix."
            label="Copier une consigne rapide"
          />
          <Button variant="primary" icon="sparkles" onClick={() => navigate('/nouvelle')}>
            Décrire une formation
          </Button>
        </div>
      </section>

      <ImportModal open={importing} onClose={() => setImporting(false)} />
    </div>
  )
}
