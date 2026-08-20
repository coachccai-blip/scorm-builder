import { useMemo, useState } from 'react'
import type { Course } from '../lib/schema'
import { runChecks } from '../lib/checks'
import { buildScormPackage, download } from '../lib/package'
import { buildManifest } from '../lib/manifest'
import { externalizeSvgs } from '../lib/package'
import { Button, Chip, CodeBlock, Icon, SectionTitle } from './ui'

export function ChecksPanel({ course }: { course: Course }) {
  const report = useMemo(() => runChecks(course), [course])
  const [building, setBuilding] = useState(false)
  const [built, setBuilt] = useState<{ files: string[]; size: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showManifest, setShowManifest] = useState(false)

  const manifest = useMemo(() => {
    if (!report.course) return ''
    const { course: exported, assets } = externalizeSvgs(report.course)
    return buildManifest(exported, [
      'index.html',
      'course.js',
      'course.json',
      'player/player.js',
      'player/player.css',
      'fonts/montserrat-latin.woff2',
      'fonts/montserrat-latin-ext.woff2',
      'fonts/OFL.txt',
      ...Object.keys(assets),
    ])
  }, [report.course])

  const build = async () => {
    setBuilding(true)
    setError(null)
    try {
      const result = await buildScormPackage(course)
      download(result.blob, result.filename)
      setBuilt({ files: result.files, size: result.blob.size })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBuilding(false)
    }
  }

  return (
    <div className="space-y-6">
      <section
        className={`surface p-6 ${report.ok ? 'border-ok/30 bg-ok/[.04]' : 'border-ko/40 bg-ko/[.05]'}`}
      >
        <div className="flex flex-wrap items-center gap-4">
          <span
            className={`grid h-12 w-12 place-items-center rounded-2xl border ${
              report.ok ? 'border-ok/40 bg-ok/10 text-ok' : 'border-ko/40 bg-ko/10 text-ko'
            }`}
          >
            <Icon name={report.ok ? 'check' : 'warning'} size={22} />
          </span>
          <div className="flex-1">
            <h2 className="font-title text-[17px] font-semibold text-ink">
              {report.ok
                ? 'Prêt à exporter'
                : `${report.blocking.length} point${report.blocking.length > 1 ? 's' : ''} bloquant${report.blocking.length > 1 ? 's' : ''}`}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
              {report.ok
                ? 'Schéma valide, illustrations conformes, aucune ressource externe. Le paquet peut être produit.'
                : 'Le paquet ne sera pas produit tant que ces points ne sont pas corrigés.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip tone={report.ok ? 'ok' : 'ko'}>{report.blocking.length} bloquants</Chip>
            <Chip tone={report.warnings.length ? 'accent' : 'default'}>
              {report.warnings.length} signalés
            </Chip>
            <Button variant="primary" icon="download" onClick={build} disabled={!report.ok || building}>
              {building ? 'Construction…' : 'Exporter le SCORM'}
            </Button>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-ko/40 bg-ko/[.08] px-4 py-3 text-[13px] text-ink-2">
            {error}
          </p>
        )}
        {built && (
          <p className="mt-4 rounded-xl border border-ok/30 bg-ok/[.07] px-4 py-3 text-[13px] text-ink-2">
            Paquet produit : {built.files.length} fichiers, {Math.round(built.size / 1024)} Ko,
            manifeste à la racine.
          </p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="surface p-6">
          <SectionTitle hint="Un seul de ces points suffit à empêcher l’export : ce sont ceux qui font échouer un import dans le LMS.">
            Contrôles bloquants
          </SectionTitle>
          {report.blocking.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/[.07] px-4 py-3 text-[13px] text-ok">
              <Icon name="check" size={16} />
              Tout est conforme.
            </p>
          ) : (
            <ul className="space-y-2">
              {report.blocking.map((finding, i) => (
                <li key={i} className="rounded-xl border border-ko/30 bg-ko/[.06] px-4 py-3">
                  <p className="text-[13px] leading-relaxed text-ink">{finding.message}</p>
                  {finding.where && (
                    <p className="mt-1 font-mono text-[11px] text-ink-3">{finding.where}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface p-6">
          <SectionTitle hint="Signalés sans bloquer : à regarder, pas à corriger d’office.">
            Points de vigilance
          </SectionTitle>
          {report.warnings.length === 0 ? (
            <p className="rounded-xl border border-brand/10 bg-brand/[.03] px-4 py-3 text-[13px] text-ink-3">
              Rien à signaler.
            </p>
          ) : (
            <ul className="space-y-2">
              {report.warnings.map((finding, i) => (
                <li key={i} className="rounded-xl border border-accent-ink/25 bg-accent/[.06] px-4 py-3">
                  <p className="text-[13px] leading-relaxed text-ink-2">{finding.message}</p>
                  {finding.where && (
                    <p className="mt-1 font-mono text-[11px] text-ink-3">{finding.where}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="surface p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <SectionTitle hint="Manifeste SCORM 1.2 : un seul SCO, aucun masteryscore — il n’y a pas de seuil de réussite.">
              <span className="inline-flex items-center gap-2">
                <Icon name="code" size={18} />
                imsmanifest.xml
              </span>
            </SectionTitle>
          </div>
          <Button onClick={() => setShowManifest((v) => !v)}>
            {showManifest ? 'Masquer' : 'Afficher'}
          </Button>
        </div>
        {showManifest && manifest && <CodeBlock text={manifest} maxHeight={420} />}
      </section>
    </div>
  )
}
