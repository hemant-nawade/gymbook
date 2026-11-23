import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Avatar, Dumbbell } from './ui'
import { fmtDate } from '../lib/format'

/** Glossy digital membership card with a QR code of the member ID (scan or show at the front desk). */
export default function MemberCard({ gymName, gymCode, name, code, photo, plan, validTill, status, since }: {
  gymName: string; gymCode?: string; name: string; code: string; photo?: string | null; plan?: string | null
  validTill?: string | null; status: string; since?: string | null
}) {
  const [qr, setQr] = useState<string>('')
  useEffect(() => {
    QRCode.toDataURL(`FITDESK:${gymCode || ''}:${code}`, { margin: 1, width: 220, color: { dark: '#14161C', light: '#FFFFFF' } }).then(setQr).catch(() => setQr(''))
  }, [code, gymCode])
  const live = status === 'active' || status === 'expiring'
  return (
    <div className="glass-hero mirror-auto rise p-5">
      <div className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/15 blur-xl" />
      <div className="absolute -bottom-20 left-8 h-48 w-48 rounded-full bg-violet-400/30 blur-2xl" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-6 w-6 text-white" />
            <p className="max-w-[180px] truncate text-sm font-extrabold uppercase tracking-[.16em] text-white/90">{gymName}</p>
          </div>
          <span className={`chip py-1 backdrop-blur ${live ? 'bg-white/25 text-white' : 'bg-ink-900/40 text-white'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${live ? 'heartbeat bg-emerald-300' : 'bg-red-300'}`} /> {status === 'no_plan' ? 'No plan' : status.charAt(0).toUpperCase() + status.slice(1)}
          </span>
        </div>
        <div className="mt-5 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <Avatar name={name} url={photo} size={58} ring />
              <div className="min-w-0">
                <p className="truncate text-xl font-extrabold leading-tight">{name}</p>
                <p className="font-mono text-lg font-bold tracking-[.2em] text-white/90">{code}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-[13px]">
              <div><p className="text-white/70">Plan</p><p className="truncate font-extrabold">{plan || '—'}</p></div>
              <div><p className="text-white/70">Valid till</p><p className="font-extrabold">{validTill ? fmtDate(validTill) : '—'}</p></div>
              <div><p className="text-white/70">Since</p><p className="font-extrabold">{since ? fmtDate(since).slice(3) : '—'}</p></div>
            </div>
          </div>
          {qr && <img src={qr} alt="Member QR" className="pop h-24 w-24 shrink-0 rounded-2xl bg-white p-1.5 shadow-xl" />}
        </div>
      </div>
    </div>
  )
}
