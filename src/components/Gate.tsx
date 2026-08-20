import { useEffect, useRef, useState, type FormEvent } from 'react'
import { checkPassword, unlock } from '../lib/access'
import { Icon } from './ui'

/**
 * Écran d'entrée. Il masque l'atelier tant que le mot de passe n'a pas été saisi.
 * Voir `src/lib/access.ts` : c'est une barrière d'interface, pas un contrôle d'accès.
 */
export function Gate({ onOpen }: { onOpen: () => void }) {
  const [value, setValue] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'refused'>('idle')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!value.trim()) return
    setState('checking')
    if (await checkPassword(value)) {
      unlock()
      onOpen()
      return
    }
    setState('refused')
    setValue('')
    inputRef.current?.focus()
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand ring-1 ring-brand/20">
            <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
              <rect x="9" y="9" width="14" height="3" rx="1.5" fill="#FF6633" />
              <rect x="9" y="15" width="10" height="3" rx="1.5" fill="#eaf1f7" />
              <rect x="9" y="21" width="6" height="3" rx="1.5" fill="#6c8296" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block font-title text-[17px] font-bold tracking-tight text-ink">
              Atelier SCORM
            </span>
            <span className="block text-[10.5px] font-semibold uppercase tracking-[.2em] text-ink-3">
              Micro-elearning
            </span>
          </span>
        </div>

        <div className="surface p-7">
          <h1 className="font-title text-[21px] font-bold leading-tight tracking-tight text-ink">
            Accès réservé
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">
            Entrez le mot de passe de l’atelier pour accéder aux formations.
          </p>

          <form onSubmit={submit} className="mt-6">
            <label className="block">
              <span className="label">Mot de passe</span>
              <input
                ref={inputRef}
                type="password"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value)
                  if (state === 'refused') setState('idle')
                }}
                autoComplete="current-password"
                aria-label="Mot de passe de l’atelier"
                aria-invalid={state === 'refused'}
                className={`field ${state === 'refused' ? 'border-ko/60' : ''}`}
              />
            </label>

            {state === 'refused' && (
              <p
                role="alert"
                className="mt-3 flex items-center gap-2 text-[12.5px] text-ko"
              >
                <Icon name="warning" size={15} />
                Mot de passe incorrect.
              </p>
            )}

            <button
              type="submit"
              disabled={!value.trim() || state === 'checking'}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full
                bg-gradient-to-r from-accent-2 to-accent-ink px-5 py-3 font-title text-[14px]
                font-semibold text-white shadow-[0_10px_28px_-12px_rgba(168,55,26,.55)]
                transition hover:-translate-y-px disabled:cursor-not-allowed
                disabled:opacity-40 disabled:hover:translate-y-0"
            >
              {state === 'checking' ? 'Vérification…' : 'Entrer'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[11.5px] leading-relaxed text-ink-3">
          Cet écran masque l’interface ; il ne chiffre pas les formations.
          N’y publiez rien qui ne pourrait pas être public.
        </p>
      </div>
    </div>
  )
}
