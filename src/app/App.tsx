import { useState, useSyncExternalStore } from 'react'
import { store } from '../lib/store'
import { navigate, useRoute } from './useRoute'
import { Gallery } from '../components/Gallery'
import { NewCourse } from '../components/NewCourse'
import { CourseView } from '../components/CourseView'
import { About } from '../components/About'
import { Gate } from '../components/Gate'
import { isUnlocked, lock } from '../lib/access'
import { Button, Icon } from '../components/ui'

function Header() {
  const route = useRoute()
  return (
    // En-tête collant seulement à partir du petit écran : sur téléphone, il
    // recouvrait le pied de page du module dans l'aperçu — un doigt visant
    // « Suivant » atterrissait sur la barre du site.
    <header className="z-40 border-b border-brand/10 bg-white/85 backdrop-blur-xl sm:sticky sm:top-0">
      <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-5 py-3.5 sm:px-8">
        <a
          href="#/"
          className="group flex items-center gap-3"
          onClick={(e) => {
            e.preventDefault()
            navigate('/')
          }}
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand ring-1 ring-brand/20">
            <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
              <rect x="9" y="9" width="14" height="3" rx="1.5" fill="#FF6633" />
              <rect x="9" y="15" width="10" height="3" rx="1.5" fill="#eaf1f7" />
              <rect x="9" y="21" width="6" height="3" rx="1.5" fill="#6c8296" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block whitespace-nowrap font-title text-[15px] font-bold tracking-tight text-ink">
              Atelier SCORM
            </span>
            <span className="hidden whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[.2em] text-ink-3 min-[380px]:block">
              Micro-elearning
            </span>
          </span>
        </a>

        <nav className="ml-3 hidden items-center gap-1 sm:flex">
          {[
            { to: '/', label: 'Galerie', active: route.name === 'gallery' || route.name === 'course' },
            { to: '/atelier', label: 'Comment ça marche', active: route.name === 'about' },
          ].map((item) => (
            <a
              key={item.to}
              href={`#${item.to}`}
              onClick={(e) => {
                e.preventDefault()
                navigate(item.to)
              }}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                item.active ? 'bg-brand/10 text-ink' : 'text-ink-3 hover:bg-brand/[.05] hover:text-ink-2'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Button variant="primary" icon="plus" onClick={() => navigate('/nouvelle')}>
            {/* En dessous de 400 px, l'intitulé complet pousse l'en-tête hors de l'écran. */}
            <span className="hidden min-[400px]:inline">Nouvelle formation</span>
            <span className="min-[400px]:hidden">Nouvelle</span>
          </Button>
        </div>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-brand/10 py-8">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-5 text-[12px] text-ink-3 sm:px-8">
        <span>SCORM 1.2 · sans seuil de réussite · aucune ressource externe dans les paquets</span>
        <span className="ml-auto flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <Icon name="shield" size={14} />
            Le JSON est la source de vérité — le SCORM est regénéré à la demande
          </span>
          <button
            onClick={() => {
              lock()
              location.reload()
            }}
            className="text-ink-3 underline underline-offset-2 transition hover:text-ink-2"
          >
            Verrouiller
          </button>
        </span>
      </div>
    </footer>
  )
}

export function App() {
  const route = useRoute()
  const entries = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot)
  const [open, setOpen] = useState(isUnlocked)

  if (!open) return <Gate onOpen={() => setOpen(true)} />

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-8 sm:px-8">
        {route.name === 'gallery' && <Gallery entries={entries} />}
        {route.name === 'new' && <NewCourse />}
        {route.name === 'about' && <About />}
        {route.name === 'course' && <CourseView slug={route.slug!} tab={route.tab} />}
      </main>
      <Footer />
    </div>
  )
}
