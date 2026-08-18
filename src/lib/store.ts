import { migrate, parseCourse, type Course } from './schema'

/**
 * Archive locale des formations.
 *
 * Deux étages, volontairement :
 *  - les formations **versionnées** dans le dépôt (`src/content/courses/*.json`).
 *    C'est là que Claude Code écrit : ajouter un fichier suffit à le faire apparaître
 *    dans la galerie, et le cours est alors partagé avec toute l'équipe ;
 *  - les formations **locales**, gardées dans le navigateur, pour tout ce qui est
 *    importé ou retouché sans passer par un commit.
 *
 * Le JSON reste la source de vérité dans les deux cas ; le SCORM est regénéré à la demande.
 */

const STORAGE_KEY = 'atelier.formations.v1'

const bundled = import.meta.glob<{ default: unknown }>('../content/courses/*.json', {
  eager: true,
})

export type Origin = 'repo' | 'local' | 'repo-modifié'

export interface Entry {
  course: Course
  origin: Origin
}

const listeners = new Set<() => void>()
let cache: Entry[] | null = null

function readLocal(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function writeLocal(map: Record<string, unknown>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  cache = null
  listeners.forEach((fn) => fn())
}

function repoCourses(): Map<string, Course> {
  const map = new Map<string, Course>()
  Object.entries(bundled).forEach(([path, module]) => {
    const result = parseCourse(migrate(module.default))
    if (result.ok) map.set(result.course.slug, result.course)
    else console.error(`Formation invalide ignorée : ${path}`, result.issues)
  })
  return map
}

function build(): Entry[] {
  const repo = repoCourses()
  const local = readLocal()
  const entries = new Map<string, Entry>()

  repo.forEach((course, slug) => entries.set(slug, { course, origin: 'repo' }))

  Object.entries(local).forEach(([slug, raw]) => {
    const result = parseCourse(migrate(raw))
    if (!result.ok) return
    entries.set(slug, {
      course: result.course,
      origin: repo.has(slug) ? 'repo-modifié' : 'local',
    })
  })

  return [...entries.values()].sort((a, b) =>
    (b.course.updatedAt ?? b.course.createdAt).localeCompare(a.course.updatedAt ?? a.course.createdAt),
  )
}

export const store = {
  list(): Entry[] {
    if (!cache) cache = build()
    return cache
  },
  get(slug: string): Entry | undefined {
    return store.list().find((e) => e.course.slug === slug)
  },
  save(course: Course) {
    const local = readLocal()
    local[course.slug] = { ...course, updatedAt: new Date().toISOString() }
    writeLocal(local)
  },
  /** Supprime la version locale ; si le cours vient du dépôt, il réapparaît tel qu'il y est écrit. */
  remove(slug: string) {
    const local = readLocal()
    delete local[slug]
    writeLocal(local)
  },
  isLocalOnly(slug: string): boolean {
    return store.get(slug)?.origin === 'local'
  },
  duplicate(slug: string): Course | null {
    const entry = store.get(slug)
    if (!entry) return null
    const base = entry.course
    const taken = new Set(store.list().map((e) => e.course.slug))
    let candidate = `${base.slug}-copie`
    let n = 2
    while (taken.has(candidate)) candidate = `${base.slug}-copie-${n++}`
    const copy: Course = {
      ...JSON.parse(JSON.stringify(base)),
      id: crypto.randomUUID(),
      slug: candidate,
      title: `${base.title} (copie)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    store.save(copy)
    return copy
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  snapshot(): Entry[] {
    return store.list()
  },
}

if (typeof window !== 'undefined') {
  // Deux onglets ouverts sur l'atelier restent d'accord entre eux.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      cache = null
      listeners.forEach((fn) => fn())
    }
  })
}
