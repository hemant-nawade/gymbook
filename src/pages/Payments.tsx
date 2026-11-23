import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Wallet } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDateTime, inr } from '../lib/format'
import { Avatar, Empty, PageHeader, Segmented, Spinner } from '../components/ui'

type Row = { id: string; amount: number; mode: string; note: string | null; paid_on: string; member_id: string; members: { name: string; member_code: string; photo_url: string | null } }
type Range = 'today' | 'week' | 'month' | 'all'

export default function Payments() {
  const { gym } = useGym()
  const [range, setRange] = useState<Range>('month')
  const [rows, setRows] = useState<Row[] | null>(null)

  useEffect(() => {
    if (!gym) return
    setRows(null)
    const now = new Date()
    const from = range === 'today' ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : range === 'week' ? new Date(now.getTime() - 6 * 86400000)
      : range === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : null
    let q = supabase.from('payments').select('id, amount, mode, note, paid_on, member_id, members(name, member_code, photo_url)')
      .eq('gym_id', gym.id).order('paid_on', { ascending: false }).limit(500)
    if (from) q = q.gte('paid_on', from.toISOString())
    q.then(({ data }) => setRows((data as unknown as Row[]) || []))
  }, [gym, range])

  const summary = useMemo(() => {
    const s = { total: 0, cash: 0, upi: 0, card: 0, bank: 0 } as Record<string, number>
    for (const r of rows || []) { s.total += Number(r.amount); s[r.mode] += Number(r.amount) }
    return s
  }, [rows])

  return (
    <div className="rise">
      <PageHeader title="Payments" subtitle="All fees collected" icon={<Wallet className="h-6 w-6" />} />
      <div className="mb-4"><Segmented<Range> value={range} onChange={setRange} options={[
        { value: 'today', label: 'Today' }, { value: 'week', label: '7 days' }, { value: 'month', label: 'This month' }, { value: 'all', label: 'All time' },
      ]} /></div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="glass-dark mirror-auto col-span-2 rounded-[22px] p-4 sm:col-span-1">
          <p className="text-sm text-white/70">Collected</p>
          <p className="text-2xl font-extrabold">{inr(summary.total)}</p>
        </div>
        {(['cash', 'upi', 'card', 'bank'] as const).map((k) => (
          <div key={k} className="card p-4">
            <p className="text-xs font-bold uppercase text-ink-400">{k}</p>
            <p className="text-lg font-extrabold">{inr(summary[k])}</p>
          </div>
        ))}
      </div>

      {!rows ? <Spinner /> : rows.length === 0 ? (
        <div className="card"><Empty icon={<Wallet className="h-6 w-6" />} title="No payments in this period" text="Payments recorded while adding or renewing members show up here." /></div>
      ) : (
        <div className="card divide-y divide-white/70">
          {rows.map((r) => (
            <Link key={r.id} to={`/app/members/${r.member_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-white/60">
              <Avatar name={r.members?.name || '?'} url={r.members?.photo_url} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.members?.name} <span className="text-xs font-bold text-ink-400">{r.members?.member_code}</span></p>
                <p className="truncate text-xs text-ink-500">{fmtDateTime(r.paid_on)}{r.note && ` · ${r.note}`}</p>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-emerald-600">+{inr(r.amount)}</p>
                <p className="text-[11px] font-bold uppercase text-ink-400">{r.mode}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
