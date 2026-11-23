import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { supabase, type Plan } from '../lib/supabase'
import { durationLabel, inr, todayISO } from '../lib/format'
import { Field } from './ui'

export type PlanDraft = {
  planId: string; start: string; discount: number; includeAdmission: boolean; paid: number; mode: 'cash' | 'upi' | 'card' | 'bank'
}

export const emptyDraft = (): PlanDraft => ({ planId: '', start: todayISO(), discount: 0, includeAdmission: true, paid: 0, mode: 'cash' })

export function draftTotal(d: PlanDraft, plans: Plan[]) {
  const p = plans.find((x) => x.id === d.planId)
  if (!p) return 0
  return Math.max(0, Number(p.price) + (d.includeAdmission ? Number(p.admission_fee) : 0) - (d.discount || 0))
}

export function usePlans(gymId: string | undefined) {
  const [plans, setPlans] = useState<Plan[]>([])
  useEffect(() => {
    if (!gymId) return
    supabase.from('plans').select('*').eq('gym_id', gymId).eq('is_active', true).order('price')
      .then(({ data }) => setPlans((data as Plan[]) || []))
  }, [gymId])
  return plans
}

export default function PlanPicker({ plans, value, onChange, isRenewal }: {
  plans: Plan[]; value: PlanDraft; onChange: (d: PlanDraft) => void; isRenewal?: boolean
}) {
  const plan = plans.find((p) => p.id === value.planId)
  const total = useMemo(() => draftTotal(value, plans), [value, plans])
  const set = (patch: Partial<PlanDraft>) => onChange({ ...value, ...patch })

  const pick = (p: Plan) => {
    const inc = !isRenewal && Number(p.admission_fee) > 0
    const t = Math.max(0, Number(p.price) + (inc ? Number(p.admission_fee) : 0) - (value.discount || 0))
    onChange({ ...value, planId: p.id, includeAdmission: inc, paid: t })
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        {plans.map((p) => {
          const on = p.id === value.planId
          return (
            <button type="button" key={p.id} onClick={() => pick(p)}
              className={`relative rounded-2xl border-2 p-3 text-left transition ${on ? 'border-brand-500 bg-brand-50' : 'border-ink-100 bg-white hover:border-ink-200'}`}>
              {on && <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-white"><Check className="h-3 w-3" /></span>}
              <p className="pr-5 font-bold leading-tight">{p.name}</p>
              <p className="text-xs text-ink-500">{durationLabel(p.duration_value, p.duration_unit)}</p>
              <p className="mt-1.5 text-lg font-extrabold">{inr(p.price)}</p>
            </button>
          )
        })}
      </div>
      {plans.length === 0 && <p className="text-sm text-ink-500">No active plans. Create one in Plans first.</p>}

      {plan && (
        <div className="space-y-4 rounded-2xl bg-white/55 p-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date"><input className="input" type="date" value={value.start} onChange={(e) => set({ start: e.target.value })} /></Field>
            <Field label="Discount (₹)">
              <input className="input" type="number" min={0} inputMode="numeric" value={value.discount || ''}
                onChange={(e) => { const d = Number(e.target.value) || 0; const t = Math.max(0, Number(plan.price) + (value.includeAdmission ? Number(plan.admission_fee) : 0) - d); onChange({ ...value, discount: d, paid: t }) }} />
            </Field>
          </div>
          {Number(plan.admission_fee) > 0 && (
            <label className="flex items-center gap-2.5 text-sm font-semibold text-ink-700">
              <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={value.includeAdmission}
                onChange={(e) => { const inc = e.target.checked; const t = Math.max(0, Number(plan.price) + (inc ? Number(plan.admission_fee) : 0) - (value.discount || 0)); onChange({ ...value, includeAdmission: inc, paid: t }) }} />
              Add admission fee ({inr(plan.admission_fee)})
            </label>
          )}
          <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-3">
            <span className="text-sm font-semibold text-ink-600">Total</span>
            <span className="text-xl font-extrabold">{inr(total)}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Paid now (₹)">
              <input className="input" type="number" min={0} max={total} inputMode="numeric" value={value.paid || ''}
                onChange={(e) => set({ paid: Math.min(total, Number(e.target.value) || 0) })} />
            </Field>
            <Field label="Payment mode">
              <select className="input" value={value.mode} onChange={(e) => set({ mode: e.target.value as PlanDraft['mode'] })}>
                <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option>
              </select>
            </Field>
          </div>
          {total - value.paid > 0 && (
            <p className="text-sm font-semibold text-red-600">Balance due: {inr(total - value.paid)}</p>
          )}
        </div>
      )}
    </div>
  )
}
