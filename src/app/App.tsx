import { useSyncExternalStore } from 'react'
import { store } from '../lib/store'
import { navigate, useRoute } from './useRoute'
import { Gallery } from '../components/Gallery'
import { NewCourse } from '../components/NewCourse'
import { CourseView } from '../components/CourseView'
import { About } from '../components/About'
import { Button, Icon } from '../components/ui'

function Header() {
  const route = useRoute()
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-5 py-3.5 sm:px-8">
        <a
          href="#/"
          className="group flex items-center gap-3"
          onClick={(e) => {
            e.preventDefault()
            navigate('/')
          }}
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand ring-1 ring-white/10">
            <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
              <path d="M9 8h4v12h9v4H9z" fill="#FF6633" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block font-title text-[15px] font-bold tracking-tight text-ink">
              Atelier SCORM
            </span>
            <span className="block text-[10.5px] font-semibold uppercase tracking-[.2em] text-ink-3">
              Leyton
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
                item.active ? 'bg-white/10 text-ink' : 'text-ink-3 hover:bg-white/5 hover:text-ink-2'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Button variant="primary" icon="plus" onClick={() => navigate('/nouvelle')}>
            Nouvelle formation
          </Button>
        </div>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 py-8">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-5 text-[12px] text-ink-3 sm:px-8">
        <span>SCORM 1.2 · sans seuil de réussite · aucune ressource externe dans les paquets</span>
        <span className="ml-auto flex items-center gap-1.5">
          <Icon name="shield" size={14} />
          Le JSON est la source de vérité — le SCORM est regénéré à la demande
        </span>
      </div>
    </footer>
  )
}

export function App() {
  const route = useRoute()
  const entries = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot)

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
