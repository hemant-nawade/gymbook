import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, CalendarCheck, Camera, Check, IndianRupee, KeyRound, MessageCircle, Pencil, Phone, Plus, RefreshCw, Scale, Send, Trash2, UserX,
} from 'lucide-react'
import MemberCard from '../components/MemberCard'
import { AreaChart } from '../components/charts'
import { uploadMemberPhoto } from '../lib/photo'
import { errMsg, PUBLIC_URL, supabase, type MemberOverview, type Membership, type Payment } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, fmtDateTime, inr, todayISO, waLink } from '../lib/format'
import { Button, ErrorNote, Field, Modal, Ring, Segmented, Spinner, StatusBadge, toast } from '../components/ui'
import PlanPicker, { emptyDraft, usePlans, type PlanDraft } from '../components/PlanPicker'
import { reminderText } from './Dashboard'

export default function MemberDetail() {
  const { id } = useParams()
  const { gym } = useGym()
  const navigate = useNavigate()
  const plans = usePlans(gym?.id)
  const [m, setM] = useState<MemberOverview | null>(null)
  const [ships, setShips] = useState<Membership[]>([])
  const [pays, setPays] = useState<Payment[]>([])
  const [att, setAtt] = useState<string[]>([])
  const [hasPin, setHasPin] = useState(false)
  const [tab, setTab] = useState<'plans' | 'payments' | 'attendance' | 'progress'>('plans')
  const [modal, setModal] = useState<null | 'renew' | 'pay' | 'pin' | 'delete' | 'progress'>(null)
  const [progress, setProgress] = useState<Progress[]>([])
  const [photoBusy, setPhotoBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    if (!id) return
    const [a, b, c, d, e, f] = await Promise.all([
      supabase.from('member_overview').select('*').eq('id', id).single(),
      supabase.from('memberships').select('*').eq('member_id', id).order('end_date', { ascending: false }),
      supabase.from('payments').select('*').eq('member_id', id).order('paid_on', { ascending: false }),
      supabase.from('attendance').select('check_date').eq('member_id', id).order('check_date', { ascending: false }).limit(90),
      supabase.rpc('member_has_pin', { p_member: id }),
      supabase.from('member_progress').select('*').eq('member_id', id).order('recorded_on'),
    ])
    setProgress(f.error ? [] : ((f.data as Progress[]) || []))
    setM(a.data as MemberOverview)
    setShips((b.data as Membership[]) || [])
    setPays((c.data as Payment[]) || [])
    setAtt(((d.data as { check_date: string }[]) || []).map((x) => x.check_date))
    setHasPin(Boolean(e.data))
  }, [id])

  useEffect(() => { load() }, [load])

  if (!m || !gym) return <Spinner />

  const checkedToday = att[0] === todayISO()
  const pct = m.start_date && m.end_date
    ? Math.min(100, Math.max(0, ((Date.now() - new Date(m.start_date).getTime()) / (new Date(m.end_date).getTime() - new Date(m.start_date).getTime() + 86400000)) * 100))
    : 0

  async function checkIn() {
    const { data, error } = await supabase.rpc('check_in_member', { p_gym: gym!.id, p_code: m!.member_code })
    if (error) return toast(errMsg(error), 'err')
    toast((data as { already: boolean }).already ? 'Already checked in today' : 'Checked in ✓')
    load()
  }

  async function toggleActive() {
    const { error } = await supabase.from('members').update({ is_active: !m!.is_active }).eq('id', m!.id)
    if (error) return toast(errMsg(error), 'err')
    toast(m!.is_active ? 'Marked inactive' : 'Marked active')
    load()
  }

  const portalMsg = `Hi ${m.name.split(' ')[0]}, welcome to ${gym.name}! 💪\n\nView your membership, payments & attendance here:\n${PUBLIC_URL}/portal?gym=${gym.code}\n\nGym code: ${gym.code}\nMember ID: ${m.member_code}\nPIN: last 4 digits of your mobile (unless the gym changed it)`

  return (
    <div className="rise mx-auto max-w-4xl space-y-4">
      <Link to="/app/members" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500"><ArrowLeft className="h-4 w-4" /> Members</Link>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-3">
          <MemberCard gymName={gym.name} gymCode={gym.code} name={m.name} code={m.member_code} photo={m.photo_url}
            plan={m.plan_name} validTill={m.end_date} status={m.status} since={m.joined_on} />
          <div className="grid grid-cols-5 gap-2">
            {m.phone && <a href={`tel:${m.phone}`} className="glass flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold text-ink-700"><Phone className="h-[18px] w-[18px]" />Call</a>}
            {m.phone && <a href={waLink(m.phone, (m.status === 'expiring' || m.status === 'expired') ? reminderText(m, gym.name) : `Hi ${m.name.split(' ')[0]}, `)} target="_blank" rel="noreferrer" className="glass flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold text-emerald-700"><MessageCircle className="h-[18px] w-[18px]" />WhatsApp</a>}
            <button onClick={checkIn} disabled={checkedToday || !m.is_active} className="glass flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold text-sky-700 disabled:opacity-60">
              {checkedToday ? <Check className="h-[18px] w-[18px]" /> : <CalendarCheck className="h-[18px] w-[18px]" />}{checkedToday ? 'In today' : 'Check-in'}
            </button>
            <button onClick={() => setModal('pin')} className="glass flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold text-violet-700"><KeyRound className="h-[18px] w-[18px]" />Portal</button>
            <button onClick={() => fileRef.current?.click()} disabled={photoBusy} className="glass flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold text-pink-700 disabled:opacity-60">
              <Camera className={`h-[18px] w-[18px] ${photoBusy ? 'animate-pulse' : ''}`} />{photoBusy ? 'Uploading' : 'Photo'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0]; e.target.value = ''
              if (!file) return
              setPhotoBusy(true)
              try { await uploadMemberPhoto(gym.id, m.id, file); toast('Photo updated'); load() } catch (er) { toast(errMsg(er), 'err') } finally { setPhotoBusy(false) }
            }} />
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold">Membership</h2>
              <StatusBadge status={m.status} />
            </div>
            <Link to={`/app/members/${m.id}/edit`} className="rounded-xl p-2 text-ink-400 hover:bg-white/70"><Pencil className="h-[18px] w-[18px]" /></Link>
          </div>
          {m.plan_name ? (
            <div className="mt-4 flex items-center gap-5">
              <Ring value={Math.max(0, m.days_left || 0)} max={Math.max(1, m.start_date && m.end_date ? Math.round((new Date(m.end_date).getTime() - new Date(m.start_date).getTime()) / 864e5) + 1 : 30)} size={116} stroke={12}
                color={m.days_left! < 0 ? '#EF4444' : m.days_left! <= 7 ? '#F59E0B' : 'url(#fd-ring)'}>
                <span className="text-3xl font-extrabold leading-none">{Math.max(0, m.days_left || 0)}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-ink-500">days left</span>
              </Ring>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xl font-extrabold">{m.plan_name}</p>
                <p className="text-sm font-medium text-ink-500">{fmtDate(m.start_date)} → {fmtDate(m.end_date)}</p>
                <p className={`text-sm font-bold ${m.days_left! < 0 ? 'text-red-600' : m.days_left! <= 7 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {m.days_left! < 0 ? `Expired ${-m.days_left!} days ago` : m.days_left === 0 ? 'Ends today' : `Active · ${Math.round(pct)}% used`}
                </p>
                {m.total_due > 0 && <span className="chip bg-red-100 py-1 text-red-700">Due {inr(m.total_due)}</span>}
              </div>
            </div>
          ) : <p className="mt-3 text-sm text-ink-500">No membership assigned yet.</p>}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Button onClick={() => setModal('renew')} icon={<RefreshCw className="h-4 w-4" />} disabled={!m.is_active}>{m.plan_name ? 'Renew' : 'Add plan'}</Button>
            <Button variant="secondary" onClick={() => setModal('pay')} icon={<IndianRupee className="h-4 w-4" />} disabled={!ships.some((s) => s.total > s.amount_paid)}>Collect due</Button>
          </div>
          <p className="mt-3 text-xs font-semibold text-ink-400">{m.phone} · Joined {fmtDate(m.joined_on)}</p>
        </div>
      </div>

      {/* History */}
      <div className="card p-5">
        <Segmented value={tab} onChange={setTab} options={[
          { value: 'plans', label: 'Memberships', count: ships.length },
          { value: 'payments', label: 'Payments', count: pays.length },
          { value: 'attendance', label: 'Attendance', count: att.length },
          { value: 'progress', label: 'Progress', count: progress.length },
        ]} />
        <div className="mt-3">
          {tab === 'plans' && (ships.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">No memberships yet</p> :
            <div className="divide-y divide-white/70">
              {ships.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold">{s.plan_name}</p>
                    <p className="text-xs text-ink-500">{fmtDate(s.start_date)} → {fmtDate(s.end_date)}{Number(s.discount) > 0 && ` · ₹${s.discount} off`}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{inr(s.total)}</p>
                    <p className={`text-xs font-semibold ${s.total > s.amount_paid ? 'text-red-600' : 'text-emerald-600'}`}>
                      {s.total > s.amount_paid ? `Due ${inr(s.total - s.amount_paid)}` : 'Paid'}
                    </p>
                  </div>
                </div>
              ))}
            </div>)}
          {tab === 'payments' && (pays.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">No payments yet</p> :
            <div className="divide-y divide-white/70">
              {pays.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{inr(p.amount)} <span className="ml-1 rounded bg-ink-100 px-1.5 py-0.5 text-[11px] font-bold uppercase text-ink-600">{p.mode}</span></p>
                    <p className="truncate text-xs text-ink-500">{fmtDateTime(p.paid_on)}{p.note && ` · ${p.note}`}</p>
                  </div>
                  {m.phone && (
                    <a href={waLink(m.phone, `🧾 Payment receipt — ${gym.name}\n\nMember: ${m.name} (${m.member_code})\nAmount: ${inr(p.amount)}\nMode: ${p.mode.toUpperCase()}\nDate: ${fmtDateTime(p.paid_on)}\n\nThank you! 💪`)}
                      target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                      <Send className="h-3.5 w-3.5" /> Receipt
                    </a>
                  )}
                </div>
              ))}
            </div>)}
          {tab === 'attendance' && (att.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">No check-ins yet</p> :
            <div className="flex flex-wrap gap-1.5 pt-1">
              {att.map((d) => <span key={d} className="rounded-lg bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700">{fmtDate(d).slice(0, 6)}</span>)}
            </div>)}
        {tab === 'progress' && (
          <div className="pt-1">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-ink-500">{progress.length ? `Weight: ${progress[0].weight_kg ?? '—'} → ${progress[progress.length - 1].weight_kg ?? '—'} kg` : 'Track weight & body measurements'}</p>
              <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setModal('progress')}>Add</Button>
            </div>
            {progress.filter((p) => p.weight_kg).length >= 2 && (
              <AreaChart data={progress.filter((p) => p.weight_kg).map((p) => ({ label: fmtDate(p.recorded_on).slice(0, 6), value: Number(p.weight_kg) }))} height={130} format={(n) => `${n} kg`} />
            )}
            {progress.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">No measurements yet</p> : (
              <div className="mt-2 divide-y divide-white/70">
                {[...progress].reverse().map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="flex items-center gap-2 font-semibold"><Scale className="h-4 w-4 text-ink-400" />{fmtDate(p.recorded_on)}</span>
                    <span className="font-bold">{p.weight_kg ? `${p.weight_kg} kg` : ''}{p.body_fat ? ` · ${p.body_fat}% fat` : ''}{p.waist_cm ? ` · waist ${p.waist_cm}` : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Info + danger */}
      <div className="card grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2">
        {[
          ['Email', m.email], ['Gender', m.gender], ['Date of birth', m.dob && fmtDate(m.dob)], ['Blood group', m.blood_group],
          ['Height', m.height_cm && `${m.height_cm} cm`], ['Weight', m.weight_kg && `${m.weight_kg} kg`], ['Goal', m.goal],
          ['Emergency', m.emergency_contact], ['Address', m.address], ['Notes', m.notes],
        ].filter(([, v]) => v).map(([k, v]) => (
          <div key={k as string}><p className="text-xs font-semibold text-ink-400">{k}</p><p className="font-medium">{v}</p></div>
        ))}
        <div className="flex gap-2 pt-2 sm:col-span-2">
          <Button variant="secondary" size="sm" onClick={toggleActive} icon={<UserX className="h-4 w-4" />}>{m.is_active ? 'Mark inactive' : 'Mark active'}</Button>
          <Button variant="danger" size="sm" onClick={() => setModal('delete')} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
        </div>
      </div>

      <RenewModal open={modal === 'renew'} onClose={() => setModal(null)} memberId={m.id} plans={plans}
        defaultStart={m.end_date && m.days_left! >= 0 ? addDay(m.end_date) : todayISO()} isRenewal={ships.length > 0}
        onDone={() => { setModal(null); load() }} />
      <PayModal open={modal === 'pay'} onClose={() => setModal(null)} member={m} ships={ships} onDone={() => { setModal(null); load() }} />
      <PinModal open={modal === 'pin'} onClose={() => setModal(null)} memberId={m.id} hasPin={hasPin} phone={m.phone} portalMsg={portalMsg}
        onDone={() => { setHasPin(true) }} />
      <ProgressModal open={modal === 'progress'} onClose={() => setModal(null)} gymId={gym.id} memberId={m.id} onDone={() => { setModal(null); setTab('progress'); load() }} />
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete member?"
        footer={<div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setModal(null)}>Cancel</Button>
          <Button variant="danger" className="flex-1" onClick={async () => {
            const { error } = await supabase.from('members').delete().eq('id', m.id)
            if (error) return toast(errMsg(error), 'err')
            toast('Member deleted'); navigate('/app/members', { replace: true })
          }}>Delete forever</Button></div>}>
        <p className="text-sm text-ink-600">This removes <b>{m.name}</b> with all memberships, payments and attendance. Tip: use <b>Mark inactive</b> instead to keep history.</p>
      </Modal>
    </div>
  )
}

type Progress = { id: string; recorded_on: string; weight_kg: number | null; body_fat: number | null; waist_cm: number | null; chest_cm: number | null; arms_cm: number | null }

function ProgressModal({ open, onClose, gymId, memberId, onDone }: { open: boolean; onClose: () => void; gymId: string; memberId: string; onDone: () => void }) {
  const [f, setF] = useState({ recorded_on: todayISO(), weight_kg: '', body_fat: '', chest_cm: '', waist_cm: '', arms_cm: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  async function save() {
    setBusy(true); setErr(null)
    const num = (v: string) => (v ? Number(v) : null)
    const { error } = await supabase.from('member_progress').insert({ gym_id: gymId, member_id: memberId, recorded_on: f.recorded_on,
      weight_kg: num(f.weight_kg), body_fat: num(f.body_fat), chest_cm: num(f.chest_cm), waist_cm: num(f.waist_cm), arms_cm: num(f.arms_cm) })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    if (f.weight_kg) await supabase.from('members').update({ weight_kg: Number(f.weight_kg) }).eq('id', memberId)
    toast('Progress saved 💪'); onDone()
  }
  return (
    <Modal open={open} onClose={onClose} title="Add body measurement"
      footer={<Button className="w-full" size="lg" onClick={save} loading={busy} disabled={!f.weight_kg && !f.body_fat && !f.waist_cm}>Save</Button>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><input className="input" type="date" value={f.recorded_on} onChange={set('recorded_on')} /></Field>
          <Field label="Weight (kg)"><input className="input text-lg font-bold" type="number" inputMode="decimal" value={f.weight_kg} onChange={set('weight_kg')} autoFocus /></Field>
          <Field label="Body fat (%)"><input className="input" type="number" inputMode="decimal" value={f.body_fat} onChange={set('body_fat')} /></Field>
          <Field label="Waist (cm)"><input className="input" type="number" inputMode="decimal" value={f.waist_cm} onChange={set('waist_cm')} /></Field>
          <Field label="Chest (cm)"><input className="input" type="number" inputMode="decimal" value={f.chest_cm} onChange={set('chest_cm')} /></Field>
          <Field label="Arms (cm)"><input className="input" type="number" inputMode="decimal" value={f.arms_cm} onChange={set('arms_cm')} /></Field>
        </div>
        <ErrorNote msg={err} />
      </div>
    </Modal>
  )
}

const addDay = (d: string) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + 1); return x.toLocaleDateString('en-CA') }

function RenewModal({ open, onClose, memberId, plans, defaultStart, isRenewal, onDone }: {
  open: boolean; onClose: () => void; memberId: string; plans: ReturnType<typeof usePlans>; defaultStart: string; isRenewal: boolean; onDone: () => void
}) {
  const [d, setD] = useState<PlanDraft>(emptyDraft())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (open) { setD({ ...emptyDraft(), start: defaultStart }); setErr(null) } }, [open, defaultStart])
  async function save() {
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('add_membership', {
      p_member: memberId, p_plan: d.planId, p_start: d.start, p_discount: d.discount,
      p_include_admission: d.includeAdmission, p_paid: d.paid, p_mode: d.mode, p_note: isRenewal ? 'Renewal' : 'New plan',
    })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('Membership added ✓'); onDone()
  }
  return (
    <Modal open={open} onClose={onClose} title={isRenewal ? 'Renew membership' : 'Add membership'}
      footer={<Button className="w-full" size="lg" onClick={save} loading={busy} disabled={!d.planId}>Save membership</Button>}>
      <PlanPicker plans={plans} value={d} onChange={setD} isRenewal={isRenewal} />
      <div className="mt-3"><ErrorNote msg={err} /></div>
    </Modal>
  )
}

function PayModal({ open, onClose, member, ships, onDone }: {
  open: boolean; onClose: () => void; member: MemberOverview; ships: Membership[]; onDone: () => void
}) {
  const dueShips = ships.filter((s) => s.total > s.amount_paid)
  const [sid, setSid] = useState('')
  const [amt, setAmt] = useState(0)
  const [mode, setMode] = useState<Payment['mode']>('cash')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    const s = dueShips[0]
    setSid(s?.id || ''); setAmt(s ? s.total - s.amount_paid : 0); setNote(''); setErr(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const sel = dueShips.find((s) => s.id === sid)
  async function save() {
    setBusy(true); setErr(null)
    const { error } = await supabase.from('payments').insert({ gym_id: member.gym_id, member_id: member.id, membership_id: sid, amount: amt, mode, note: note || 'Due payment' })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(`${inr(amt)} received ✓`); onDone()
  }
  return (
    <Modal open={open} onClose={onClose} title="Collect payment"
      footer={<Button className="w-full" size="lg" onClick={save} loading={busy} disabled={!sid || amt <= 0}>Save {inr(amt)}</Button>}>
      <div className="space-y-4">
        <Field label="For membership">
          <select className="input" value={sid} onChange={(e) => { setSid(e.target.value); const s = dueShips.find((x) => x.id === e.target.value); setAmt(s ? s.total - s.amount_paid : 0) }}>
            {dueShips.map((s) => <option key={s.id} value={s.id}>{s.plan_name} ({fmtDate(s.start_date)}) — due {inr(s.total - s.amount_paid)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)"><input className="input" type="number" inputMode="numeric" min={1} max={sel ? sel.total - sel.amount_paid : undefined} value={amt || ''} onChange={(e) => setAmt(Math.min(sel ? sel.total - sel.amount_paid : 0, Number(e.target.value) || 0))} /></Field>
          <Field label="Mode">
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as Payment['mode'])}>
              <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option>
            </select>
          </Field>
        </div>
        <Field label="Note"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" /></Field>
        <ErrorNote msg={err} />
      </div>
    </Modal>
  )
}

function PinModal({ open, onClose, memberId, hasPin, phone, portalMsg, onDone }: {
  open: boolean; onClose: () => void; memberId: string; hasPin: boolean; phone: string | null; portalMsg: string; onDone: () => void
}) {
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (open) { setPin(''); setErr(null) } }, [open])
  async function save() {
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('set_member_pin', { p_member: memberId, p_pin: pin })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('PIN updated ✓'); onDone(); setPin('')
  }
  const msg = pin.length >= 4 ? portalMsg.replace(/PIN: .*/, `PIN: ${pin}`) : portalMsg
  return (
    <Modal open={open} onClose={onClose} title="Member portal access">
      <div className="space-y-4">
        <div className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${hasPin ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
          {hasPin ? '✓ Portal PIN is set — member can log in' : 'No PIN set yet — set one so the member can log in'}
        </div>
        <Field label={hasPin ? 'Set a new PIN' : 'Set PIN'} hint="4 to 6 digits">
          <div className="flex gap-2">
            <input className="input tracking-[.3em]" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••" />
            <Button onClick={save} loading={busy} disabled={pin.length < 4}>Save</Button>
          </div>
        </Field>
        <ErrorNote msg={err} />
        {phone && (
          <a href={waLink(phone, msg)} target="_blank" rel="noreferrer"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 font-semibold text-white">
            <MessageCircle className="h-4 w-4" /> Send login details on WhatsApp
          </a>
        )}
      </div>
    </Modal>
  )
}
