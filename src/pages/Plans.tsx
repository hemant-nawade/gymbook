import { useCallback, useEffect, useState } from 'react'
import { CreditCard, Pencil, Plus, Trash2 } from 'lucide-react'
import { errMsg, supabase, type Plan } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { durationLabel, inr } from '../lib/format'
import { Button, Empty, ErrorNote, Field, Modal, PageHeader, Spinner, toast } from '../components/ui'

type Draft = { id?: string; name: string; duration_value: string; duration_unit: 'day' | 'month'; price: string; admission_fee: string; description: string; is_active: boolean }
const blank: Draft = { name: '', duration_value: '1', duration_unit: 'month', price: '', admission_fee: '0', description: '', is_active: true }

export default function Plans() {
  const { gym } = useGym()
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [edit, setEdit] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!gym) return
    const { data } = await supabase.from('plans').select('*').eq('gym_id', gym.id).order('is_active', { ascending: false }).order('price')
    setPlans((data as Plan[]) || [])
  }, [gym])
  useEffect(() => { load() }, [load])

  async function save() {
    if (!edit || !gym) return
    setBusy(true); setErr(null)
    const row = {
      gym_id: gym.id, name: edit.name.trim(), duration_value: Number(edit.duration_value), duration_unit: edit.duration_unit,
      price: Number(edit.price) || 0, admission_fee: Number(edit.admission_fee) || 0, description: edit.description || null, is_active: edit.is_active,
    }
    const { error } = edit.id ? await supabase.from('plans').update(row).eq('id', edit.id) : await supabase.from('plans').insert(row)
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(edit.id ? 'Plan updated' : 'Plan created'); setEdit(null); load()
  }

  async function remove(p: Plan) {
    if (!confirm(`Delete plan "${p.name}"? Existing memberships stay as they are.`)) return
    const { error } = await supabase.from('plans').delete().eq('id', p.id)
    if (error) return toast(errMsg(error), 'err')
    load()
  }

  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setEdit({ ...edit!, [k]: e.target.value })

  return (
    <div className="rise">
      <PageHeader title="Membership plans" subtitle="Set your own durations and prices" icon={<CreditCard className="h-6 w-6" />}
        action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => { setErr(null); setEdit({ ...blank }) }}>New plan</Button>} />
      {!plans ? <Spinner /> : plans.length === 0 ? (
        <div className="card"><Empty icon={<CreditCard className="h-6 w-6" />} title="No plans yet" text="Create plans like Monthly, Quarterly, Couple, Personal Training…"
          action={<Button onClick={() => setEdit({ ...blank })}>Create plan</Button>} /></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className={`card relative p-5 ${p.is_active ? '' : 'opacity-60'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-lg font-extrabold">{p.name}</p>
                  <p className="text-sm font-medium text-ink-500">{durationLabel(p.duration_value, p.duration_unit)}</p>
                </div>
                {!p.is_active && <span className="chip bg-ink-100 text-ink-500">Hidden</span>}
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight">{inr(p.price)}</p>
              <p className="text-sm text-ink-500">{Number(p.admission_fee) > 0 ? `+ ${inr(p.admission_fee)} admission` : 'No admission fee'}</p>
              {p.description && <p className="mt-2 text-sm text-ink-600">{p.description}</p>}
              <div className="mt-4 flex gap-2">
                <Button variant="secondary" size="sm" className="flex-1" icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => { setErr(null); setEdit({ id: p.id, name: p.name, duration_value: String(p.duration_value), duration_unit: p.duration_unit, price: String(p.price), admission_fee: String(p.admission_fee), description: p.description || '', is_active: p.is_active }) }}>Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => remove(p)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit plan' : 'New plan'}
        footer={<Button className="w-full" size="lg" onClick={save} loading={busy} disabled={!edit?.name || !edit?.duration_value}>Save plan</Button>}>
        {edit && (
          <div className="space-y-4">
            <Field label="Plan name"><input className="input" value={edit.name} onChange={set('name')} placeholder="e.g. Monthly + Cardio" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Duration"><input className="input" type="number" min={1} inputMode="numeric" value={edit.duration_value} onChange={set('duration_value')} /></Field>
              <Field label="Unit">
                <select className="input" value={edit.duration_unit} onChange={set('duration_unit')}><option value="month">Months</option><option value="day">Days</option></select>
              </Field>
              <Field label="Price (₹)"><input className="input" type="number" min={0} inputMode="numeric" value={edit.price} onChange={set('price')} /></Field>
              <Field label="Admission fee (₹)"><input className="input" type="number" min={0} inputMode="numeric" value={edit.admission_fee} onChange={set('admission_fee')} /></Field>
            </div>
            <Field label="Description"><input className="input" value={edit.description} onChange={set('description')} placeholder="What's included" /></Field>
            <label className="flex items-center gap-2.5 text-sm font-semibold">
              <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} />
              Show this plan when adding members
            </label>
            <ErrorNote msg={err} />
          </div>
        )}
      </Modal>
    </div>
  )
}
