import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Camera } from 'lucide-react'
import { uploadMemberPhoto } from '../lib/photo'
import { errMsg, supabase, type Member } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { todayISO } from '../lib/format'
import { Button, ErrorNote, Field, Spinner, toast } from '../components/ui'
import PlanPicker, { emptyDraft, usePlans, type PlanDraft } from '../components/PlanPicker'

const blank = {
  name: '', phone: '', email: '', gender: '', dob: '', joined_on: todayISO(), address: '', emergency_contact: '',
  blood_group: '', height_cm: '', weight_kg: '', goal: '', notes: '',
}

export default function MemberForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { gym } = useGym()
  const navigate = useNavigate()
  const plans = usePlans(gym?.id)
  const [params] = useSearchParams()
  const enquiryId = params.get('enquiry')
  const [f, setF] = useState({ ...blank, name: params.get('name') || '', phone: params.get('phone') || '' })
  const [photo, setPhoto] = useState<File | null>(null)
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  const [draft, setDraft] = useState<PlanDraft>(emptyDraft())
  const [loading, setLoading] = useState(editing)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (!id) return
    supabase.from('members').select('*').eq('id', id).single().then(({ data }) => {
      const m = data as Member
      if (m) setF(Object.fromEntries(Object.keys(blank).map((k) => [k, (m as unknown as Record<string, unknown>)[k] ?? ''])) as typeof blank)
      setLoading(false)
    })
  }, [id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!gym) return
    setBusy(true); setErr(null)
    const payload = {
      name: f.name.trim(), phone: f.phone.trim() || null, email: f.email.trim() || null,
      gender: f.gender || null, dob: f.dob || null, joined_on: f.joined_on || todayISO(),
      address: f.address || null, emergency_contact: f.emergency_contact || null, blood_group: f.blood_group || null,
      height_cm: f.height_cm ? Number(f.height_cm) : null, weight_kg: f.weight_kg ? Number(f.weight_kg) : null,
      goal: f.goal || null, notes: f.notes || null,
    }
    try {
      if (editing) {
        const { error } = await supabase.from('members').update(payload).eq('id', id!)
        if (error) throw error
        toast('Member updated')
        navigate(`/app/members/${id}`, { replace: true })
        return
      }
      const { data, error } = await supabase.from('members').insert({ ...payload, gym_id: gym.id }).select().single()
      if (error) throw error
      const m = data as Member
      // default portal PIN = last 4 digits of phone
      const digits = (m.phone || '').replace(/\D/g, '')
      if (digits.length >= 4) await supabase.rpc('set_member_pin', { p_member: m.id, p_pin: digits.slice(-4) })
      if (draft.planId) {
        const { error: e2 } = await supabase.rpc('add_membership', {
          p_member: m.id, p_plan: draft.planId, p_start: draft.start, p_discount: draft.discount,
          p_include_admission: draft.includeAdmission, p_paid: draft.paid, p_mode: draft.mode, p_note: 'New joining',
        })
        if (e2) throw e2
      }
      if (photo) { try { await uploadMemberPhoto(gym.id, m.id, photo) } catch (pe) { toast(errMsg(pe), 'err') } }
      if (enquiryId) await supabase.from('enquiries').update({ status: 'joined', member_id: m.id }).eq('id', enquiryId)
      toast(`Member added · ID ${m.member_code} 🎉`)
      navigate(`/app/members/${m.id}`, { replace: true })
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Spinner />

  return (
    <div className="rise mx-auto max-w-2xl">
      <Link to={editing ? `/app/members/${id}` : '/app/members'} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-500">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight">{editing ? 'Edit member' : 'New member'}</h1>

      <form onSubmit={submit} className="space-y-5">
        <section className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Basic details</h2>
            {!editing && (
              <label className="relative flex h-16 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-white/70 text-ink-400 ring-2 ring-white shadow-md hover:text-brand-500">
                {preview ? <img src={preview} className="h-full w-full object-cover" alt="" /> : <Camera className="h-6 w-6" />}
                <input type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
              </label>
            )}
          </div>
          {enquiryId && <p className="rounded-2xl bg-emerald-50/90 px-3 py-2 text-sm font-semibold text-emerald-700">Converting enquiry → member. It will be marked as joined.</p>}
          <Field label="Full name *"><input className="input" required value={f.name} onChange={set('name')} placeholder="e.g. Ravi Kumar" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mobile *" hint={!editing ? 'Last 4 digits become the member portal PIN' : undefined}>
              <input className="input" required type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" />
            </Field>
            <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} placeholder="optional" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Gender">
              <select className="input" value={f.gender} onChange={set('gender')}>
                <option value="">—</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
              </select>
            </Field>
            <Field label="Date of birth"><input className="input" type="date" value={f.dob} onChange={set('dob')} /></Field>
            <Field label="Joining date"><input className="input" type="date" value={f.joined_on} onChange={set('joined_on')} /></Field>
          </div>
          <Field label="Address"><input className="input" value={f.address} onChange={set('address')} placeholder="optional" /></Field>
          <Field label="Emergency contact"><input className="input" value={f.emergency_contact} onChange={set('emergency_contact')} placeholder="Name & phone" /></Field>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="font-bold">Fitness info <span className="text-sm font-medium text-ink-400">(optional)</span></h2>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Height (cm)"><input className="input" type="number" inputMode="decimal" value={f.height_cm} onChange={set('height_cm')} /></Field>
            <Field label="Weight (kg)"><input className="input" type="number" inputMode="decimal" value={f.weight_kg} onChange={set('weight_kg')} /></Field>
            <Field label="Blood group">
              <select className="input" value={f.blood_group} onChange={set('blood_group')}>
                <option value="">—</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map((b) => <option key={b}>{b}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Goal">
            <select className="input" value={f.goal} onChange={set('goal')}>
              <option value="">—</option>
              {['Weight loss', 'Muscle gain', 'General fitness', 'Strength', 'Endurance', 'Rehab / medical'].map((g) => <option key={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Notes"><textarea className="input min-h-[72px]" value={f.notes} onChange={set('notes')} placeholder="Injuries, trainer, preferences…" /></Field>
        </section>

        {!editing && (
          <section className="card space-y-4 p-5">
            <div>
              <h2 className="font-bold">Membership plan</h2>
              <p className="text-sm text-ink-500">Pick a plan and record the payment. You can skip this and add later.</p>
            </div>
            <PlanPicker plans={plans} value={draft} onChange={setDraft} />
          </section>
        )}

        <ErrorNote msg={err} />
        <div className="safe-bottom sticky bottom-[72px] z-10 -mx-4 bg-gradient-to-t from-ink-50 via-ink-50 to-transparent px-4 pb-2 pt-4 lg:static lg:mx-0 lg:bg-none lg:p-0">
          <Button type="submit" size="lg" className="w-full" loading={busy}>{editing ? 'Save changes' : 'Add member'}</Button>
        </div>
      </form>
    </div>
  )
}
