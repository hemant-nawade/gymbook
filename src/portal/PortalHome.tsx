import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CalendarCheck, Check, Clock, Dumbbell, KeyRound, LogOut, MapPin, Phone, Receipt, Flame } from 'lucide-react'
import { errMsg, supabase, type MemberStatus } from '../lib/supabase'
import { fmtDate, fmtDateTime, inr, todayISO } from '../lib/format'
import { Avatar, Button, ErrorNote, Field, Modal, Segmented, Spinner, StatusBadge, toast } from '../components/ui'
import { getToken, setToken } from './PortalLogin'

type Portal = {
  gym: { name: string; code: string; phone: string | null; address: string | null; city: string | null; open_time: string | null; close_time: string | null }
  member: {
    id: string; member_code: string; name: string; phone: string | null; photo_url: string | null; joined_on: string
    blood_group: string | null; height_cm: number | null; weight_kg: number | null; goal: string | null
    status: MemberStatus; plan_name: string | null; start_date: string | null; end_date: string | null; days_left: number | null
    total: number | null; amount_paid: number | null; total_due: number
  }
  memberships: { id: string; plan_name: string; start_date: string; end_date: string; total: number; amount_paid: number }[]
  payments: { id: string; amount: number; mode: string; paid_on: string; note: string | null }[]
  attendance: string[]
  checked_in_today: boolean
}

function streak(dates: string[]) {
  const set = new Set(dates)
  let n = 0
  const d = new Date(todayISO() + 'T00:00:00')
  if (!set.has(todayISO())) d.setDate(d.getDate() - 1)
  while (set.has(d.toLocaleDateString('en-CA'))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

export default function PortalHome() {
  const navigate = useNavigate()
  const token = getToken()
  const [data, setData] = useState<Portal | null>(null)
  const [tab, setTab] = useState<'payments' | 'plans' | 'attendance'>('payments')
  const [busy, setBusy] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)

  const logout = useCallback(async () => {
    if (token) await supabase.rpc('member_logout', { p_token: token })
    setToken(null); navigate('/portal', { replace: true })
  }, [token, navigate])

  const load = useCallback(async () => {
    if (!token) return
    const { data, error } = await supabase.rpc('member_portal', { p_token: token })
    if (error) { if (error.message.includes('SESSION_EXPIRED')) { setToken(null); navigate('/portal', { replace: true }) } return }
    setData(data as Portal)
  }, [token, navigate])
  useEffect(() => { load() }, [load])

  if (!token) return <Navigate to="/portal" replace />
  if (!data) return <Spinner className="min-h-screen" />
  const { gym, member: m } = data
  const live = m.status === 'active' || m.status === 'expiring'
  const thisMonth = data.attendance.filter((d) => d.slice(0, 7) === todayISO().slice(0, 7)).length

  async function selfCheckin() {
    setBusy(true)
    const { error } = await supabase.rpc('member_self_checkin', { p_token: token })
    setBusy(false)
    if (error) return toast(errMsg(error), 'err')
    toast('Checked in — have a great workout! 💪'); load()
  }

  return (
    <div className="safe-top safe-bottom min-h-full bg-ink-50">
      <header className="sticky top-0 z-20 border-b border-ink-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white"><Dumbbell className="h-[18px] w-[18px]" /></div>
            <p className="truncate font-extrabold">{gym.name}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setPinOpen(true)} className="rounded-xl p-2 text-ink-500 hover:bg-ink-100" title="Change PIN"><KeyRound className="h-5 w-5" /></button>
            <button onClick={logout} className="rounded-xl p-2 text-ink-500 hover:bg-ink-100" title="Log out"><LogOut className="h-5 w-5" /></button>
          </div>
        </div>
      </header>

      <main className="rise mx-auto max-w-xl space-y-4 px-4 py-5">
        {/* Member card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-brand-500 to-brand-700 p-5 text-white shadow-[0_16px_40px_-16px_rgba(255,91,31,.7)]">
          <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10" />
          <div className="absolute -bottom-20 left-10 h-44 w-44 rounded-full bg-white/10" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-white/80">Member card</p>
              <span className="chip bg-white/20 text-white">{m.status === 'no_plan' ? 'No plan' : m.status.charAt(0).toUpperCase() + m.status.slice(1)}</span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="rounded-full ring-2 ring-white/60"><Avatar name={m.name} url={m.photo_url} size={56} /></div>
              <div className="min-w-0">
                <p className="truncate text-xl font-extrabold">{m.name}</p>
                <p className="font-mono text-lg font-bold tracking-widest text-white/90">{m.member_code}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-sm">
              <div><p className="text-white/70">Plan</p><p className="truncate font-bold">{m.plan_name || '—'}</p></div>
              <div><p className="text-white/70">Valid till</p><p className="font-bold">{m.end_date ? fmtDate(m.end_date) : '—'}</p></div>
              <div><p className="text-white/70">Member since</p><p className="font-bold">{fmtDate(m.joined_on).slice(3)}</p></div>
            </div>
          </div>
        </div>

        {/* Status strip */}
        <div className="grid grid-cols-3 gap-3">
          <div className="card p-3.5 text-center">
            <p className={`text-2xl font-extrabold ${m.days_left === null ? 'text-ink-400' : m.days_left < 0 ? 'text-red-600' : m.days_left <= 7 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {m.days_left === null ? '—' : Math.max(0, m.days_left)}
            </p>
            <p className="text-xs font-semibold text-ink-500">Days left</p>
          </div>
          <div className="card p-3.5 text-center">
            <p className="text-2xl font-extrabold">{thisMonth}</p>
            <p className="text-xs font-semibold text-ink-500">Visits this month</p>
          </div>
          <div className="card p-3.5 text-center">
            <p className="flex items-center justify-center gap-1 text-2xl font-extrabold"><Flame className="h-5 w-5 text-brand-500" />{streak(data.attendance)}</p>
            <p className="text-xs font-semibold text-ink-500">Day streak</p>
          </div>
        </div>

        {m.total_due > 0 && (
          <div className="flex items-center justify-between rounded-2xl bg-red-50 px-4 py-3.5">
            <div><p className="text-sm font-semibold text-red-700">Pending amount</p><p className="text-xs text-red-600">Please pay at the front desk</p></div>
            <p className="text-xl font-extrabold text-red-700">{inr(m.total_due)}</p>
          </div>
        )}
        {m.status === 'expired' && (
          <div className="rounded-2xl bg-amber-50 px-4 py-3.5 text-sm font-semibold text-amber-800">
            Your membership ended on {fmtDate(m.end_date)}. Renew at the front desk to continue.
          </div>
        )}

        {data.checked_in_today ? (
          <div className="flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-50 font-semibold text-emerald-700"><Check className="h-5 w-5" /> Checked in today</div>
        ) : (
          <Button size="lg" className="w-full" onClick={selfCheckin} loading={busy} disabled={!live} icon={<CalendarCheck className="h-5 w-5" />}>
            I'm at the gym — Check in
          </Button>
        )}

        <div className="card p-4">
          <Segmented value={tab} onChange={setTab} options={[
            { value: 'payments', label: 'Payments', count: data.payments.length },
            { value: 'plans', label: 'Plans', count: data.memberships.length },
            { value: 'attendance', label: 'Attendance', count: data.attendance.length },
          ]} />
          <div className="mt-2">
            {tab === 'payments' && (data.payments.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">No payments yet</p> :
              <div className="divide-y divide-ink-100">{data.payments.map((p) => (
                <div key={p.id} className="flex items-center gap-3 py-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Receipt className="h-4 w-4" /></div>
                  <div className="flex-1"><p className="font-semibold">{inr(p.amount)}</p><p className="text-xs text-ink-500">{fmtDateTime(p.paid_on)}</p></div>
                  <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[11px] font-bold uppercase text-ink-600">{p.mode}</span>
                </div>))}
              </div>)}
            {tab === 'plans' && (data.memberships.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">No memberships yet</p> :
              <div className="divide-y divide-ink-100">{data.memberships.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3">
                  <div><p className="font-semibold">{s.plan_name}</p><p className="text-xs text-ink-500">{fmtDate(s.start_date)} → {fmtDate(s.end_date)}</p></div>
                  <div className="text-right"><p className="font-bold">{inr(s.total)}</p>
                    <p className={`text-xs font-semibold ${s.total > s.amount_paid ? 'text-red-600' : 'text-emerald-600'}`}>{s.total > s.amount_paid ? `Due ${inr(s.total - s.amount_paid)}` : 'Paid'}</p></div>
                </div>))}
              </div>)}
            {tab === 'attendance' && <AttendanceCalendar dates={data.attendance} />}
          </div>
        </div>

        <div className="card space-y-2.5 p-4 text-sm">
          <p className="font-bold">{gym.name}</p>
          {(gym.address || gym.city) && <p className="flex items-center gap-2 text-ink-600"><MapPin className="h-4 w-4 text-ink-400" />{[gym.address, gym.city].filter(Boolean).join(', ')}</p>}
          {gym.open_time && <p className="flex items-center gap-2 text-ink-600"><Clock className="h-4 w-4 text-ink-400" />{gym.open_time} – {gym.close_time}</p>}
          {gym.phone && <a href={`tel:${gym.phone}`} className="flex items-center gap-2 font-semibold text-brand-600"><Phone className="h-4 w-4" />{gym.phone}</a>}
        </div>
        <div className="flex justify-center"><StatusBadge status={m.status} /></div>
      </main>

      <ChangePin open={pinOpen} onClose={() => setPinOpen(false)} token={token} />
    </div>
  )
}

function AttendanceCalendar({ dates }: { dates: string[] }) {
  const set = new Set(dates)
  const now = new Date()
  const y = now.getFullYear(), mo = now.getMonth()
  const first = new Date(y, mo, 1).getDay()
  const days = new Date(y, mo + 1, 0).getDate()
  const today = now.getDate()
  return (
    <div className="pt-2">
      <p className="mb-2 text-sm font-bold">{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-ink-400">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}
        {Array.from({ length: first }).map((_, i) => <div key={'e' + i} />)}
        {Array.from({ length: days }).map((_, i) => {
          const d = i + 1
          const iso = `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
          const on = set.has(iso)
          return (
            <div key={d} className={`flex aspect-square items-center justify-center rounded-lg text-sm ${
              on ? 'bg-brand-500 font-bold text-white' : d === today ? 'border-2 border-brand-300 text-ink-800' : d > today ? 'text-ink-300' : 'bg-ink-50 text-ink-500'}`}>
              {d}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ChangePin({ open, onClose, token }: { open: boolean; onClose: () => void; token: string }) {
  const [oldPin, setOld] = useState('')
  const [newPin, setNew] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function save() {
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('member_change_pin', { p_token: token, p_old: oldPin, p_new: newPin })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('PIN changed ✓'); setOld(''); setNew(''); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Change PIN"
      footer={<Button className="w-full" size="lg" variant="dark" onClick={save} loading={busy} disabled={oldPin.length < 4 || newPin.length < 4}>Update PIN</Button>}>
      <div className="space-y-4">
        <Field label="Current PIN"><input className="input tracking-[.3em]" type="password" inputMode="numeric" maxLength={6} value={oldPin} onChange={(e) => setOld(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="New PIN" hint="4 to 6 digits"><input className="input tracking-[.3em]" type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(e) => setNew(e.target.value.replace(/\D/g, ''))} /></Field>
        <ErrorNote msg={err} />
      </div>
    </Modal>
  )
}
