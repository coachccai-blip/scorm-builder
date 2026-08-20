import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Course } from '../lib/schema'
import { FakeScormApi, type ScormCall } from '../lib/fakeScorm'
import { SUSPEND_LIMIT } from '../player/suspend'
import { Button, Chip, Icon } from './ui'

const METHOD_TONE: Record<ScormCall['method'], string> = {
  LMSInitialize: 'text-ok',
  LMSSetValue: 'text-accent-ink',
  LMSGetValue: 'text-ink-3',
  LMSCommit: 'text-ink',
  LMSFinish: 'text-ko',
}

const WATCHED = [
  'cmi.core.lesson_status',
  'cmi.core.score.raw',
  'cmi.core.lesson_location',
  'cmi.core.exit',
  'cmi.suspend_data',
]

function CmiPanel({ api }: { api: FakeScormApi }) {
  const calls = useSyncExternalStore(
    (fn) => api.subscribe(fn),
    () => api.getCalls(),
  )
  const data = api.getData()
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [calls.length])

  const interactions = Object.keys(data).filter((k) => /^cmi\.interactions\.\d+\.id$/.test(k)).length
  const suspend = data['cmi.suspend_data'] ?? ''

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-brand/10 p-4">
        <p className="label mb-2.5">État CMI transmis</p>
        <dl className="space-y-2">
          {WATCHED.map((key) => {
            const value = data[key] ?? ''
            return (
              <div key={key} className="flex items-baseline gap-3">
                <dt className="w-[128px] shrink-0 truncate font-mono text-[10.5px] text-ink-3" title={key}>
                  {key.replace('cmi.core.', '').replace('cmi.', '')}
                </dt>
                <dd
                  className={`min-w-0 flex-1 break-all font-mono text-[11.5px] ${
                    value ? 'text-ink' : 'text-ink-3/60'
                  }`}
                >
                  {value || '—'}
                </dd>
              </div>
            )
          })}
        </dl>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip tone={data['cmi.core.lesson_status'] === 'completed' ? 'ok' : 'default'}>
            statut : {data['cmi.core.lesson_status']}
          </Chip>
          <Chip>{interactions} interactions</Chip>
          <Chip tone={suspend.length > SUSPEND_LIMIT ? 'ko' : 'default'}>
            suspend_data : {suspend.length} / {SUSPEND_LIMIT}
          </Chip>
        </div>
      </div>

      <div className="flex items-center justify-between px-4 py-2.5">
        <p className="label mb-0">Appels à l’API ({calls.length})</p>
        <button
          onClick={() => api.reset()}
          className="text-[11.5px] text-ink-3 transition hover:text-ink"
        >
          vider
        </button>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 font-mono text-[11px]">
        {calls.length === 0 && (
          <p className="py-6 text-center text-ink-3">
            Aucun appel pour l’instant. Parcourez le module à gauche.
          </p>
        )}
        <ul className="space-y-1">
          {calls.map((call) => (
            <li key={call.n} className="flex gap-2 border-b border-brand/[.07] py-1.5 last:border-0">
              <span className="w-6 shrink-0 text-right text-ink-3/60">{call.n}</span>
              <span className={`shrink-0 ${METHOD_TONE[call.method]}`}>
                {call.method.replace('LMS', '')}
              </span>
              {call.key && (
                <span className="min-w-0 flex-1 break-all text-ink-2">
                  {call.key.replace('cmi.core.', '').replace('cmi.', '')}
                  {call.value !== undefined && (
                    <span className="text-ink-3"> = {call.value.slice(0, 90)}</span>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Écrans qui chargent une ressource distante : à signaler avant un import en intranet fermé. */
function videoScreens(course: Course): string[] {
  return course.loops.flatMap((loop, i) =>
    loop.blocks.filter((b) => b.type === 'video').map(() => `séquence ${i + 1} · ${loop.title}`),
  )
}

export function LmsPreview({ course }: { course: Course }) {
  const api = useMemo(() => new FakeScormApi(), [])
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const readyRef = useRef(false)
  const courseRef = useRef(course)
  courseRef.current = course

  // Le player cherche `window.API` en remontant les parents : on l'installe ici,
  // exactement comme le ferait un LMS.
  useEffect(() => {
    ;(window as unknown as { API?: FakeScormApi }).API = api
    return () => {
      delete (window as unknown as { API?: FakeScormApi }).API
    }
  }, [api])

  const send = () => {
    const current = courseRef.current
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'atelier:load-course', course: current, assets: current.assets },
      '*',
    )
  }

  // Le player annonce qu'il est prêt ; on lui envoie le cours une fois, et une seule.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string })?.type === 'atelier:player-ready') {
        readyRef.current = true
        send()
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Une retouche du cours met l'aperçu à jour sans recharger l'iframe.
  useEffect(() => {
    if (readyRef.current) send()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course])

  const reload = () => {
    api.reset()
    readyRef.current = false
    setReloadKey((n) => n + 1)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0">
        {videoScreens(course).length > 0 && (
          <div className="mb-3 flex items-start gap-3 rounded-xl border border-accent-ink/30 bg-accent/[.07] p-3.5 text-[12.5px] leading-relaxed text-ink-2">
            <span className="mt-px text-accent-ink">
              <Icon name="warning" size={16} />
            </span>
            <span>
              <strong className="text-ink">
                {videoScreens(course).length} écran
                {videoScreens(course).length > 1 ? 's' : ''} nécessite
                {videoScreens(course).length > 1 ? 'nt' : ''} un accès internet
              </strong>{' '}
              ({videoScreens(course).join(', ')}). La vidéo est chargée depuis un service
              externe : ces écrans resteront vides sur un intranet fermé ou derrière un
              filtrage. Tout le reste du module fonctionne hors ligne.
            </span>
          </div>
        )}

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Chip tone="ok">
            <Icon name="shield" size={13} />
            Fausse API SCORM 1.2 branchée
          </Chip>
          <span className="text-[12px] text-ink-3">
            Ce que vous voyez à droite est exactement ce qui remonterait au LMS.
          </span>
          <div className="ml-auto flex gap-2">
            <Button size="sm" onClick={() => setNarrow((v) => !v)}>
              {narrow ? 'Vue large' : 'Vue mobile 390 px'}
            </Button>
            <Button size="sm" icon="reset" onClick={reload}>
              Relancer
            </Button>
          </div>
        </div>

        <div
          className={`surface overflow-hidden bg-bg-2 ${narrow ? 'mx-auto w-[390px] max-w-full' : ''}`}
        >
          <iframe
            key={reloadKey}
            ref={iframeRef}
            src={`${import.meta.env.BASE_URL}player/preview.html`}
            title="Aperçu du module dans un LMS simulé"
            className="block h-[72vh] min-h-[520px] w-full border-0"
          />
        </div>
      </div>

      <aside className="surface h-[calc(72vh+44px)] min-h-[564px] overflow-hidden bg-bg-2">
        <CmiPanel api={api} />
      </aside>
    </div>
  )
}
