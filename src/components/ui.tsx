import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sanitizeSvg } from '../lib/svg'

/* ------------------------------------------------------------------ icônes */

const paths: Record<string, string> = {
  plus: 'M12 5v14M5 12h14',
  download: 'M12 4v11m0 0 4-4m-4 4-4-4M5 20h14',
  copy: 'M9 9V5h10v10h-4M5 9h10v10H5V9Z',
  check: 'M5 12.5 10 17.5 19 7',
  play: 'M8 5.5 19 12 8 18.5v-13Z',
  edit: 'M4 20h4L19 9l-4-4L4 16v4ZM14 6l4 4',
  trash: 'M5 7h14M10 7V5h4v2M6 7l1 13h10l1-13M10 11v6M14 11v6',
  duplicate: 'M8 8h11v11H8V8ZM5 16H3V3h13v2',
  sparkles: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
  back: 'M15 5l-7 7 7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l4.5 4.5',
  shield: 'M12 3 5 6v5.5c0 4 3 7.5 7 9.5 4-2 7-5.5 7-9.5V6l-7-3ZM9 12l2 2 4-4',
  image: 'M4 5h16v14H4V5ZM4 16l4.5-4.5 3 3L15 11l5 5M9 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  doc: 'M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  upload: 'M12 20V9m0 0 4 4m-4-4-4 4M5 4h14',
  warning: 'M12 4 3 19h18L12 4ZM12 10v4M12 17h.01',
  close: 'M6 6l12 12M18 6 6 18',
  external: 'M14 4h6v6M20 4l-8 8M18 14v6H4V6h6',
  reset: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5',
}

export function Icon({ name, size = 18, className = '' }: { name: keyof typeof paths | string; size?: number; className?: string }) {
  const d = paths[name] ?? paths.sparkles
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={d} />
    </svg>
  )
}

/* ----------------------------------------------------------------- boutons */

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'outline' | 'danger'
  icon?: string
  size?: 'sm' | 'md'
  disabled?: boolean
  title?: string
  type?: 'button' | 'submit'
  className?: string
}

export function Button({
  children,
  onClick,
  variant = 'ghost',
  icon,
  size = 'md',
  disabled,
  title,
  type = 'button',
  className = '',
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-title font-semibold ' +
    'transition duration-200 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap'
  const sizes = size === 'sm' ? 'px-3.5 py-1.5 text-[12.5px]' : 'px-5 py-2.5 text-[13.5px]'
  const variants = {
    primary:
      'bg-gradient-to-r from-accent-2 to-accent-ink text-white shadow-[0_10px_28px_-12px_rgba(168,55,26,.55)] hover:-translate-y-px hover:shadow-[0_14px_32px_-12px_rgba(168,55,26,.7)]',
    ghost: 'border border-brand/10 text-ink-2 hover:bg-brand/[.06] hover:text-ink',
    outline: 'border border-accent-ink/50 text-accent-ink hover:bg-accent/10',
    danger: 'border border-ko/40 text-ko hover:bg-ko/10',
  }[variant]

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`${base} ${sizes} ${variants} ${className}`}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  )
}

/** Bouton de copie qui confirme visuellement — utilisé partout où l'on livre un texte. */
export function CopyButton({
  value,
  label = 'Copier',
  variant = 'outline',
  size = 'sm',
}: {
  value: string
  label?: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
}) {
  const [done, setDone] = useState(false)
  const timer = useRef<number>()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Presse-papiers refusé (contexte non sécurisé) : on retombe sur une sélection manuelle.
      const area = document.createElement('textarea')
      area.value = value
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      area.remove()
    }
    setDone(true)
    timer.current = window.setTimeout(() => setDone(false), 1800)
  }

  return (
    <Button onClick={copy} variant={done ? 'outline' : variant} icon={done ? 'check' : 'copy'} size={size}>
      {done ? 'Copié' : label}
    </Button>
  )
}

/* ------------------------------------------------------------------ divers */

export function Chip({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'accent' | 'ok' | 'ko' }) {
  const tones = {
    default: 'border-brand/10 bg-brand/[.04] text-ink-2',
    accent: 'border-accent-ink/40 bg-accent/10 text-accent-ink-ink',
    ok: 'border-ok/40 bg-ok/10 text-ok',
    ko: 'border-ko/40 bg-ko/10 text-ko',
  }[tone]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tones}`}>
      {children}
    </span>
  )
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-title text-[19px] font-semibold text-ink">{children}</h2>
      {hint && <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{hint}</p>}
    </div>
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] leading-relaxed text-ink-3">{hint}</span>}
    </label>
  )
}

/** Bloc de texte livré à l'utilisateur : prompt, synopsis, JSON. */
export function CodeBlock({ text, maxHeight = 420 }: { text: string; maxHeight?: number }) {
  return (
    <pre
      className="overflow-auto rounded-xl border border-brand/10 bg-bg-2 p-4 text-[12.5px] leading-relaxed text-ink-2"
      style={{ maxHeight }}
    >
      {text}
    </pre>
  )
}

export function Empty({ icon = 'sparkles', title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center gap-3 px-8 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl border border-accent-ink/30 bg-accent/10 text-accent-ink-ink">
        <Icon name={icon} size={24} />
      </span>
      <h3 className="font-title text-[17px] font-semibold text-ink">{title}</h3>
      {children && <div className="max-w-md text-[13.5px] leading-relaxed text-ink-3">{children}</div>}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-brand/40 p-4 backdrop-blur-sm sm:p-8">
      <div
        className={`surface my-auto w-full ${wide ? 'max-w-4xl' : 'max-w-2xl'} animate-fade-up bg-white shadow-glow`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-brand/10 px-6 py-4">
          <h2 className="font-title text-[16px] font-semibold text-ink">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-3 transition hover:bg-brand/10 hover:text-ink"
            aria-label="Fermer"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

/** Miniature d'une formation : son illustration d'ouverture, ou un motif de repli. */
export function Thumbnail({
  svg,
  accent,
  className = '',
  fill = true,
}: {
  svg?: string
  accent: string
  className?: string
  fill?: boolean
}) {
  // Le markup vient d'un JSON — potentiellement importé : il est nettoyé avant insertion.
  const safe = useMemo(() => (svg ? sanitizeSvg(svg, { fill }) : null), [svg, fill])

  if (safe) {
    return (
      <div
        className={`pointer-events-none h-full w-full overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className}`}
        dangerouslySetInnerHTML={{ __html: safe }}
      />
    )
  }
  return (
    <div className={`grid h-full w-full place-items-center ${className}`}>
      <svg viewBox="0 0 200 120" className="h-full w-full opacity-70" aria-hidden="true">
        <defs>
          <linearGradient id={`g-${accent}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#002C49" />
            <stop offset="1" stopColor="#001624" />
          </linearGradient>
        </defs>
        <rect width="200" height="120" fill={`url(#g-${accent})`} />
        <circle cx="46" cy="60" r="26" fill="none" stroke="#FF6633" strokeOpacity=".55" strokeWidth="2" />
        <path d="M92 74h70M92 60h50M92 46h32" stroke="#a7bacb" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}
