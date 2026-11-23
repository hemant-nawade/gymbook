import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { avatarColor, initials, statusMeta } from '../lib/format'
import type { MemberStatus } from '../lib/supabase'

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'glass'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading, icon, className = '', children, disabled, ...rest }: BtnProps) {
  const v = {
    primary: 'text-white bg-[linear-gradient(135deg,#FF7A3D,#FF5B1F_45%,#E8407A)] shadow-[0_1px_0_rgba(255,255,255,.35)_inset,0_12px_24px_-10px_rgba(232,64,122,.7)] hover:brightness-[1.06]',
    secondary: 'glass text-ink-800 hover:bg-white/80',
    glass: 'bg-white/20 text-white border border-white/30 backdrop-blur-md hover:bg-white/30',
    ghost: 'text-ink-600 hover:bg-white/60',
    danger: 'bg-red-50/80 text-red-600 border border-red-100 hover:bg-red-100',
    dark: 'bg-ink-900 text-white hover:bg-ink-800 shadow-[0_12px_24px_-12px_rgba(20,22,28,.6)]',
  }[variant]
  const s = { sm: 'h-9 px-3 text-sm rounded-xl', md: 'h-11 px-4 text-[15px] rounded-2xl', lg: 'h-12 px-5 text-base rounded-2xl' }[size]
  return (
    <button
      className={`relative inline-flex items-center justify-center gap-2 overflow-hidden font-bold transition duration-200 active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 ${v} ${s} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Dumbbell className="h-5 w-5 dumbbell" /> : icon}
      {children}
    </button>
  )
}

export function Dumbbell({ className = 'h-8 w-8', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill={color} aria-hidden>
      <rect x="6" y="22" width="7" height="20" rx="2.5" /><rect x="51" y="22" width="7" height="20" rx="2.5" />
      <rect x="14" y="16" width="8" height="32" rx="3" /><rect x="42" y="16" width="8" height="32" rx="3" />
      <rect x="22" y="29" width="20" height="6" rx="2" />
    </svg>
  )
}

export function Spinner({ className = '', label }: { className?: string; label?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-16 ${className}`}>
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-brand-400/30 blur-xl" />
        <Dumbbell className="dumbbell relative h-12 w-12 text-brand-500" />
      </div>
      {label && <p className="text-sm font-semibold text-ink-500">{label}</p>}
    </div>
  )
}

/** Animated frosted background used behind every screen */
export function Background() {
  return (
    <div className="fd-bg" aria-hidden>
      <div className="fd-blob b1" /><div className="fd-blob b2" /><div className="fd-blob b3" /><div className="fd-blob b4" />
      <div className="fd-grid" />
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
    </label>
  )
}

export function StatusBadge({ status }: { status: MemberStatus }) {
  const m = statusMeta[status]
  return (
    <span className={`chip ${m.cls} border border-white/70`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot} ${status === 'active' ? 'heartbeat' : ''}`} />
      {m.label}
    </span>
  )
}

export function Avatar({ name, url, size = 44, ring }: { name: string; url?: string | null; size?: number; ring?: boolean }) {
  const cls = ring ? 'ring-2 ring-white shadow-[0_6px_16px_-6px_rgba(60,30,80,.45)]' : 'ring-1 ring-white/80'
  if (url) return <img src={url} alt={name} className={`shrink-0 rounded-full object-cover ${cls}`} style={{ width: size, height: size }} />
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full font-extrabold ${avatarColor(name)} ${cls}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </div>
  )
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="icon-tile pop mb-4 h-16 w-16 bg-[linear-gradient(135deg,#FF7A3D,#E8407A)]">{icon}</div>
      <p className="text-lg font-extrabold text-ink-800">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-ink-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/30 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div className="glass-strong rise flex max-h-[92vh] w-full flex-col rounded-t-[28px] sm:max-w-lg sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button onClick={onClose} className="rounded-full bg-white/70 p-1.5 text-ink-500 hover:bg-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="safe-bottom border-t border-white/70 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function PageHeader({ title, subtitle, action, icon }: { title: string; subtitle?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rise mb-5 flex items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && <div className="icon-tile h-12 w-12 bg-[linear-gradient(135deg,#FF7A3D,#E8407A)]">{icon}</div>}
        <div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink-900">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm font-medium text-ink-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

export function ErrorNote({ msg }: { msg: string | null }) {
  if (!msg) return null
  return <div className="pop rounded-2xl border border-red-100 bg-red-50/90 px-3.5 py-2.5 text-sm font-semibold text-red-700">{msg}</div>
}

export function Segmented<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition duration-200 ${
            value === o.value ? 'bg-ink-900 text-white shadow-[0_8px_18px_-8px_rgba(20,22,28,.6)]' : 'glass text-ink-600 hover:bg-white/80'}`}>
          {o.label}
          {o.count !== undefined && (
            <span className={`rounded-full px-1.5 text-xs ${value === o.value ? 'bg-white/20' : 'bg-white/80'}`}>{o.count}</span>
          )}
        </button>
      ))}
    </div>
  )
}

/** Number that counts up when it appears */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 900 }: {
  value: number; format?: (n: number) => string; duration?: number
}) {
  const [n, setN] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const start = performance.now(); const a = from.current; const b = Number(value) || 0
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const e = 1 - Math.pow(1 - p, 3)
      setN(a + (b - a) * e)
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = b
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{format(n)}</>
}

/** Circular progress ring */
export function Ring({ value, max, size = 96, stroke = 10, color = 'url(#fd-ring)', track = 'rgba(255,255,255,.6)', children }: {
  value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  const [p, setP] = useState(0)
  useEffect(() => { const t = setTimeout(() => setP(pct), 60); return () => clearTimeout(t) }, [pct])
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="fd-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#FF7A3D" /><stop offset="60%" stopColor="#E8407A" /><stop offset="100%" stopColor="#8B5CF6" /></linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/** Animated success tick with a burst of confetti */
export function SuccessBurst({ ok = true }: { ok?: boolean }) {
  const colors = ['#FF5B1F', '#E8407A', '#8B5CF6', '#FFB020', '#22C55E', '#38BDF8']
  return (
    <div className="relative h-14 w-14 shrink-0">
      {ok && <div className="confetti">
        {Array.from({ length: 14 }).map((_, i) => {
          const a = (i / 14) * Math.PI * 2
          return <i key={i} style={{ background: colors[i % colors.length], '--x': `${Math.cos(a) * 60}px`, '--y': `${Math.sin(a) * 60}px`, '--r': `${i * 47}deg` } as CSSProperties} />
        })}
      </div>}
      <div className={`pop relative flex h-14 w-14 items-center justify-center rounded-full text-white ${ok ? 'bg-emerald-500 pulse-ring' : 'bg-red-500'}`}>
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          {ok ? <path className="draw" d="M5 12.5l4.5 4.5L19 7" /> : <path className="draw" d="M12 7v6m0 4h.01" />}
        </svg>
      </div>
    </div>
  )
}

let toastTimer: number | undefined
export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  let el = document.getElementById('fd-toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'fd-toast'
    document.body.appendChild(el)
  }
  el.className = `fixed left-1/2 z-[60] -translate-x-1/2 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-2xl backdrop-blur-xl pop ${
    kind === 'ok' ? 'bg-ink-900/90' : 'bg-red-600/95'}`
  el.style.bottom = 'calc(96px + env(safe-area-inset-bottom))'
  el.style.maxWidth = '90vw'
  el.textContent = (kind === 'ok' ? '✓  ' : '!  ') + msg
  el.style.display = 'block'
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { if (el) el.style.display = 'none' }, 2800)
}
