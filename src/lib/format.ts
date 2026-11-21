import type { MemberStatus } from './supabase'

export const inr = (n: number | null | undefined) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return '—'
  const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d)
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' })

export const todayISO = () => {
  const d = new Date()
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

export const durationLabel = (v: number, u: 'day' | 'month') =>
  u === 'day' ? `${v} day${v > 1 ? 's' : ''}` : v === 12 ? '1 year' : `${v} month${v > 1 ? 's' : ''}`

export const statusMeta: Record<MemberStatus, { label: string; cls: string; dot: string }> = {
  active:   { label: 'Active',   cls: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  expiring: { label: 'Expiring', cls: 'bg-amber-50 text-amber-700',     dot: 'bg-amber-500' },
  expired:  { label: 'Expired',  cls: 'bg-red-50 text-red-700',         dot: 'bg-red-500' },
  no_plan:  { label: 'No plan',  cls: 'bg-ink-100 text-ink-600',        dot: 'bg-ink-400' },
  inactive: { label: 'Inactive', cls: 'bg-ink-100 text-ink-500',        dot: 'bg-ink-300' },
}

/** Indian mobile → wa.me link */
export const waLink = (phone: string | null | undefined, text: string) => {
  const digits = (phone || '').replace(/\D/g, '')
  const num = digits.length === 10 ? '91' + digits : digits
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
}

const avatarColors = ['bg-brand-100 text-brand-700', 'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700',
  'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-700']
export const avatarColor = (seed: string) => {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return avatarColors[h % avatarColors.length]
}
