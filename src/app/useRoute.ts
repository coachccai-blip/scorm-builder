import { useEffect, useState } from 'react'

export interface Route {
  name: 'gallery' | 'new' | 'course' | 'about'
  slug?: string
  tab?: string
}

function parse(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '')
  const [path, query] = clean.split('?')
  const tab = new URLSearchParams(query ?? '').get('onglet') ?? undefined
  const parts = path.split('/').filter(Boolean)
  if (parts[0] === 'nouvelle') return { name: 'new' }
  if (parts[0] === 'atelier') return { name: 'about' }
  if (parts[0] === 'f' && parts[1]) return { name: 'course', slug: decodeURIComponent(parts[1]), tab }
  return { name: 'gallery' }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(location.hash))
  useEffect(() => {
    const update = () => setRoute(parse(location.hash))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}

export function navigate(to: string) {
  location.hash = to
  window.scrollTo({ top: 0, behavior: 'auto' })
}
