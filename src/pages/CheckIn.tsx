import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Hash } from 'lucide-react'
import { errMsg, supabase, type MemberStatus } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, inr, todayISO } from '../lib/format'
import { Avatar, Button, PageHeader, Spinner, StatusBadge, SuccessBurst } from '../components/ui'

type Result = { member_id: string; name: string; member_code: string; status: MemberStatus; end_date: string | null; due: number; photo_url: string | null; already: boolean }
type Row = { id: string; checked_in_at: string; source: string; member_id: string; members: { name: string; member_code: string; photo_url: string | null } }

export default function CheckIn() {
  const { gym } = useGym()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<Result | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [today, setToday] = useState<Row[] | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const loadToday = useCallback(async () => {
    if (!gym) return
    const { data } = await supabase.from('attendance').select('id, checked_in_at, source, member_id, members(name, member_code, photo_url)')
      .eq('gym_id', gym.id).eq('check_date', todayISO()).order('checked_in_at', { ascending: false })
    setToday((data as unknown as Row[]) || [])
  }, [gym])
  useEffect(() => { loadToday() }, [loadToday])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!code.trim() || !gym) return
    setBusy(true); setErr(null); setRes(null)
    const { data, error } = await supabase.rpc('check_in_member', { p_gym: gym.id, p_code: code.trim() })
    setBusy(false)
    if (error) setErr(errMsg(error))
    else { setRes(data as Result); setCode(''); loadToday() }
    inputRef.current?.focus()
  }

  const bad = res && (res.status === 'expired' || res.status === 'no_plan' || res.status === 'inactive')

  return (
    <div className="rise mx-auto max-w-2xl">
      <PageHeader title="Check-in" subtitle={`${today?.length ?? 0} member${today?.length === 1 ? '' : 's'} trained today 🔥`} icon={<CalendarCheck className="h-6 w-6" />} />

      <form onSubmit={submit} className="card p-5">
        <label className="label">Member ID or mobile number</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" />
            <input ref={inputRef} autoFocus className="input h-12 pl-10 text-lg font-bold uppercase tracking-wide" value={code}
              onChange={(e) => setCode(e.target.value)} placeholder={`${gym?.member_prefix}0001`} />
          </div>
          <Button type="submit" size="lg" loading={busy} icon={<CalendarCheck className="h-5 w-5" />}>In</Button>
        </div>
        {err && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{err}</p>}
        {res && (
          <div key={res.member_id + String(res.already)} className={`pop mt-4 flex items-center gap-4 rounded-3xl border border-white/80 p-4 ${bad ? 'bg-red-50/90' : 'bg-emerald-50/90'}`}>
            <SuccessBurst ok={!bad} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Avatar name={res.name} url={res.photo_url} size={30} />
                <p className="truncate text-lg font-extrabold">{res.name}</p>
              </div>
              <p className="mt-0.5 text-sm font-medium text-ink-600">{res.member_code} · {res.end_date ? `till ${fmtDate(res.end_date)}` : 'No plan'}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <StatusBadge status={res.status} />
                {res.due > 0 && <span className="chip bg-red-100 text-red-700">Due {inr(res.due)}</span>}
              </div>
            </div>
          </div>
        )}
        {res?.already && <p className="mt-2 text-sm font-semibold text-ink-500">Already checked in earlier today.</p>}
        {bad && <Link to={`/app/members/${res!.member_id}`} className="mt-2 inline-block text-sm font-bold text-brand-600">Renew membership →</Link>}
      </form>

      <h2 className="mb-2 mt-6 font-bold">Today's check-ins</h2>
      {!today ? <Spinner /> : today.length === 0 ? (
        <p className="card px-4 py-8 text-center text-sm text-ink-500">No one has checked in yet today.</p>
      ) : (
        <div className="card divide-y divide-white/70">
          {today.map((r) => (
            <Link key={r.id} to={`/app/members/${r.member_id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/60">
              <Avatar name={r.members?.name || '?'} url={r.members?.photo_url} size={36} />
              <p className="flex-1 truncate font-semibold">{r.members?.name} <span className="text-xs font-bold text-ink-400">{r.members?.member_code}</span></p>
              {r.source === 'self' && <span className="chip bg-violet-50 text-violet-700">Self</span>}
              <span className="text-sm font-semibold text-ink-500">{new Date(r.checked_in_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
