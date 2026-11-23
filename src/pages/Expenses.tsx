import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Building2, Dumbbell as DumbbellIcon, Megaphone, Plus, Receipt, Trash2, Users, Wrench, Zap, MoreHorizontal } from 'lucide-react'
import { errMsg, supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, inr, todayISO } from '../lib/format'
import { Button, CountUp, Empty, ErrorNote, Field, Modal, PageHeader, Segmented, Spinner, toast } from '../components/ui'
import { Donut } from '../components/charts'

type Expense = { id: string; category: string; amount: number; spent_on: string; note: string | null }
export const EXPENSE_CATS: Record<string, { label: string; icon: typeof Receipt; g: string }> = {
  rent: { label: 'Rent', icon: Building2, g: 'from-orange-400 to-red-500' },
  salary: { label: 'Salary', icon: Users, g: 'from-pink-400 to-fuchsia-500' },
  electricity: { label: 'Electricity', icon: Zap, g: 'from-amber-300 to-orange-500' },
  equipment: { label: 'Equipment', icon: DumbbellIcon, g: 'from-violet-400 to-purple-600' },
  maintenance: { label: 'Maintenance', icon: Wrench, g: 'from-sky-400 to-blue-600' },
  marketing: { label: 'Marketing', icon: Megaphone, g: 'from-emerald-400 to-teal-600' },
  other: { label: 'Other', icon: MoreHorizontal, g: 'from-slate-400 to-slate-600' },
}
type Range = 'month' | 'last' | '3m' | 'all'

export default function Expenses() {
  const { gym } = useGym()
  const [range, setRange] = useState<Range>('month')
  const [rows, setRows] = useState<Expense[] | null>(null)
  const [edit, setEdit] = useState<{ category: string; amount: string; spent_on: string; note: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!gym) return
    setRows(null)
    const now = new Date()
    const iso = (d: Date) => d.toLocaleDateString('en-CA')
    let q = supabase.from('expenses').select('*').eq('gym_id', gym.id).order('spent_on', { ascending: false }).limit(500)
    if (range === 'month') q = q.gte('spent_on', iso(new Date(now.getFullYear(), now.getMonth(), 1)))
    if (range === 'last') q = q.gte('spent_on', iso(new Date(now.getFullYear(), now.getMonth() - 1, 1))).lt('spent_on', iso(new Date(now.getFullYear(), now.getMonth(), 1)))
    if (range === '3m') q = q.gte('spent_on', iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)))
    const { data, error } = await q
    if (error) { setRows([]); setErr('Expenses need the v2 database update (schema_v2.sql).'); return }
    setRows((data as Expense[]) || [])
  }, [gym, range])
  useEffect(() => { load() }, [load])

  const byCat = useMemo(() => {
    const m: Record<string, number> = {}
    for (const r of rows || []) m[r.category] = (m[r.category] || 0) + Number(r.amount)
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: EXPENSE_CATS[k]?.label || k, value: v }))
  }, [rows])
  const total = byCat.reduce((s, x) => s + x.value, 0)

  async function save() {
    if (!edit || !gym) return
    setBusy(true); setErr(null)
    const { error } = await supabase.from('expenses').insert({ gym_id: gym.id, category: edit.category, amount: Number(edit.amount), spent_on: edit.spent_on, note: edit.note || null })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(`${inr(Number(edit.amount))} expense saved`); setEdit(null); load()
  }
  async function remove(e: Expense) {
    if (!confirm(`Delete ${EXPENSE_CATS[e.category]?.label || e.category} expense of ${inr(e.amount)}?`)) return
    const { error } = await supabase.from('expenses').delete().eq('id', e.id)
    if (error) return toast(errMsg(error), 'err')
    load()
  }

  return (
    <div>
      <PageHeader title="Expenses" subtitle="Rent, salaries, bills — know your real profit" icon={<Receipt className="h-6 w-6" />}
        action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => { setErr(null); setEdit({ category: 'rent', amount: '', spent_on: todayISO(), note: '' }) }}>Add</Button>} />
      <div className="rise mb-4"><Segmented<Range> value={range} onChange={setRange} options={[
        { value: 'month', label: 'This month' }, { value: 'last', label: 'Last month' }, { value: '3m', label: '3 months' }, { value: 'all', label: 'All time' },
      ]} /></div>
      {err && !edit && <div className="mb-3"><ErrorNote msg={err} /></div>}

      <div className="mb-5 grid gap-4 lg:grid-cols-5">
        <div className="glass-dark mirror-auto rise rounded-[24px] p-5 lg:col-span-2">
          <p className="text-sm font-bold text-white/70">Total spent</p>
          <p className="mt-1 text-[40px] font-extrabold leading-none tracking-tight"><CountUp value={total} format={(n) => '₹' + Math.round(n).toLocaleString('en-IN')} /></p>
          <p className="mt-3 text-sm font-semibold text-white/70">{(rows || []).length} entries</p>
        </div>
        <div className="card rise p-5 lg:col-span-3" style={{ '--i': 1 } as CSSProperties}>
          <h2 className="mb-3 font-extrabold">Where the money goes</h2>
          <Donut data={byCat} format={(n) => inr(n)} size={130} />
        </div>
      </div>

      {!rows ? <Spinner /> : rows.length === 0 ? (
        <div className="card"><Empty icon={<Receipt className="h-7 w-7" />} title="No expenses in this period" text="Add rent, trainer salary, electricity… FitDesk shows your real profit on the dashboard."
          action={<Button onClick={() => setEdit({ category: 'rent', amount: '', spent_on: todayISO(), note: '' })}>Add expense</Button>} /></div>
      ) : (
        <div className="card divide-y divide-white/70">
          {rows.map((r, i) => {
            const c = EXPENSE_CATS[r.category] || EXPENSE_CATS.other
            const Icon = c.icon
            return (
              <div key={r.id} className="rise flex items-center gap-3 px-4 py-3" style={{ '--i': Math.min(i, 12) } as CSSProperties}>
                <div className={`icon-tile h-10 w-10 bg-gradient-to-br ${c.g}`}><Icon className="h-[18px] w-[18px]" /></div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{c.label}</p>
                  <p className="truncate text-xs font-medium text-ink-500">{fmtDate(r.spent_on)}{r.note && ` · ${r.note}`}</p>
                </div>
                <p className="font-extrabold text-red-600">−{inr(r.amount)}</p>
                <button onClick={() => remove(r)} className="rounded-xl p-2 text-ink-400 hover:bg-white/70 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Add expense"
        footer={<Button className="w-full" size="lg" onClick={save} loading={busy} disabled={!edit || !(Number(edit.amount) > 0)}>Save expense</Button>}>
        {edit && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(EXPENSE_CATS).map(([k, c]) => {
                const Icon = c.icon
                return (
                  <button key={k} type="button" onClick={() => setEdit({ ...edit, category: k })}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-xs font-bold transition ${edit.category === k ? 'bg-ink-900 text-white' : 'bg-white/70 text-ink-600'}`}>
                    <span className={`icon-tile h-9 w-9 bg-gradient-to-br ${c.g}`}><Icon className="h-4 w-4" /></span>{c.label}
                  </button>
                )
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)"><input className="input text-lg font-bold" type="number" min={1} inputMode="numeric" value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} autoFocus /></Field>
              <Field label="Date"><input className="input" type="date" value={edit.spent_on} onChange={(e) => setEdit({ ...edit, spent_on: e.target.value })} /></Field>
            </div>
            <Field label="Note"><input className="input" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} placeholder="optional" /></Field>
            <ErrorNote msg={err} />
          </div>
        )}
      </Modal>
    </div>
  )
}
