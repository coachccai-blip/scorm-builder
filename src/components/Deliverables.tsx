import { useMemo, useState } from 'react'
import type { Course } from '../lib/schema'
import { buildShortPitch, buildSynopsis, buildThumbnailPrompt } from '../lib/deliverables'
import { courseThumbnail } from '../lib/thumbnail'
import { download } from '../lib/package'
import { Button, Chip, CodeBlock, CopyButton, Icon, SectionTitle, Thumbnail } from './ui'

/** Rendu minimal du Markdown produit par le synopsis : titres, listes, emphase. */
function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => source.split('\n\n'), [source])
  return (
    <div className="space-y-3.5">
      {blocks.map((block, i) => {
        const text = block.trim()
        if (!text) return null
        if (text.startsWith('### '))
          return (
            <h4 key={i} className="pt-2 font-title text-[14.5px] font-semibold text-ink">
              {text.slice(4)}
            </h4>
          )
        if (text.startsWith('## '))
          return (
            <h3 key={i} className="pt-3 font-title text-[16px] font-semibold text-accent-ink">
              {text.slice(3)}
            </h3>
          )
        if (text.startsWith('# '))
          return (
            <h2 key={i} className="font-title text-[21px] font-bold text-ink">
              {text.slice(2)}
            </h2>
          )
        if (text === '---') return <hr key={i} className="border-brand/10" />
        if (text.startsWith('- '))
          return (
            <ul key={i} className="space-y-1.5">
              {text.split('\n').map((line, j) => (
                <li key={j} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-2">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-ink/70" />
                  <span>{line.replace(/^-\s*/, '')}</span>
                </li>
              ))}
            </ul>
          )
        const emphasised = text.startsWith('*') && text.endsWith('*') && !text.includes('\n')
        return (
          <p
            key={i}
            className={`text-[13.5px] leading-relaxed ${
              emphasised ? 'italic text-ink-3' : 'text-ink-2'
            }`}
          >
            {text.replace(/\*\*/g, '').replace(/^\*|\*$/g, '')}
          </p>
        )
      })}
    </div>
  )
}

export function Deliverables({ course }: { course: Course }) {
  const synopsis = useMemo(() => buildSynopsis(course), [course])
  const prompt = useMemo(() => buildThumbnailPrompt(course), [course])
  const pitch = useMemo(() => buildShortPitch(course), [course])
  const thumb = useMemo(() => courseThumbnail(course), [course])
  const [rendered, setRendered] = useState(true)

  const save = (text: string, name: string, type: string) =>
    download(new Blob([text], { type }), name)

  return (
    <div className="space-y-6">
      {/* ---------------------------------------------------- vignette */}
      <section className="surface overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[340px_1fr]">
          <div className="relative min-h-[220px] border-b border-brand/10 bg-gradient-to-br from-bg-2 to-white lg:border-b-0 lg:border-r">
            <Thumbnail svg={thumb} accent={course.slug} fill={false} className="p-4" />
            <span className="absolute bottom-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-[10.5px] text-ink-3 backdrop-blur">
              vignette provisoire — l’illustration d’ouverture du module
            </span>
          </div>

          <div className="min-w-0 p-6">
            <SectionTitle hint="À coller dans un générateur d’images. Le prompt est dérivé du cours lui-même : sujet, chiffre marquant, séquences — et il impose la charte du thème, bleu dominant, orange en accent seulement.">
              <span className="inline-flex items-center gap-2">
                <Icon name="image" size={18} />
                Prompt de vignette
              </span>
            </SectionTitle>

            <div className="mb-4 flex flex-wrap gap-2">
              <CopyButton value={prompt} label="Copier le prompt" variant="primary" size="md" />
              <Button
                icon="download"
                onClick={() => save(prompt, `${course.slug}-vignette-prompt.txt`, 'text/plain')}
              >
                Télécharger .txt
              </Button>
            </div>

            <CodeBlock text={prompt} maxHeight={280} />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- synopsis */}
      <section className="surface p-6">
        <div className="mb-4 flex flex-wrap items-start gap-3">
          <div className="flex-1">
            <SectionTitle hint="La fiche de la formation, telle qu’on la colle dans le catalogue du LMS. Elle est calculée à partir du course.json : elle ne peut pas se désynchroniser du module.">
              <span className="inline-flex items-center gap-2">
                <Icon name="doc" size={18} />
                Synopsis du cours
              </span>
            </SectionTitle>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1 rounded-full border border-brand/10 bg-brand/[.03] p-1">
              {[
                { key: true, label: 'Lu' },
                { key: false, label: 'Markdown' },
              ].map((mode) => (
                <button
                  key={String(mode.key)}
                  onClick={() => setRendered(mode.key)}
                  className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                    rendered === mode.key ? 'bg-accent-ink text-white' : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <CopyButton value={synopsis} label="Copier le synopsis" variant="primary" size="md" />
            <Button
              icon="download"
              onClick={() => save(synopsis, `${course.slug}-synopsis.md`, 'text/markdown')}
            >
              Télécharger .md
            </Button>
          </div>
        </div>

        {rendered ? (
          <div className="rounded-xl border border-brand/10 bg-bg-2 p-6">
            <Markdown source={synopsis} />
          </div>
        ) : (
          <CodeBlock text={synopsis} maxHeight={520} />
        )}
      </section>

      {/* ---------------------------------------------------- pitch court */}
      <section className="surface p-6">
        <SectionTitle hint="Une seule phrase, pour une carte de catalogue ou une annonce interne.">
          Pitch court
        </SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex-1 rounded-xl border border-brand/10 bg-bg-2 px-4 py-3 text-[13.5px] leading-relaxed text-ink-2">
            {pitch}
          </p>
          <CopyButton value={pitch} label="Copier" />
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {course.tags.map((tag) => (
            <Chip key={tag}>{tag}</Chip>
          ))}
        </div>
      </section>
    </div>
  )
}
