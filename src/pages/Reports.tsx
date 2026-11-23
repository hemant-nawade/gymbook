import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Clock, Download, Flame, IndianRupee, TrendingUp, Trophy, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { inr } from '../lib/format'
import { Button, CountUp, ErrorNote, PageHeader, Segmented, Spinner, toast } from '../components/ui'
import { AreaChart, BarChart, Donut } from '../components/charts'
import { EXPENSE_CATS } from './Expenses'

type Report = {
  from: string; to: string; revenue: number; expenses: number; new_members: number; visits: number
  monthly: { month: string; revenue: number; expenses: number; joins: number; visits: number }[]
  by_mode: { mode: string; amount: number }[]; by_plan: { plan: string; amount: number; count: number }[]
  by_expense: { category: string; amount: number }[]; busy_hours: { hour: number; count: number }[]
  top_members: { id: string; name: string; member_code: string; visits: number }[]
}
const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
}

export default function Reports() {
  const { gym } = useGym()
  const [months, setMonths] = useState<'3' | '6' | '12'>('6')
  const [r, setR] = useState<Report | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!gym) return
    setR(null); setErr(null)
    supabase.rpc('gym_reports', { p_gym: gym.id, p_months: Number(months) }).then(({ data, error }) => {
      if (error) setErr('Reports need the v2 database update (schema_v2.sql).')
      else setR(data as Report)
    })
  }, [gym, months])

  async function exportMembers() {
    const { data } = await supabase.from('member_overview').select('*').eq('gym_id', gym!.id).order('member_code')
    const rows = (data as any[]) || []
    downloadCsv(`${gym!.name}-members.csv`, [
      ['Member ID', 'Name', 'Mobile', 'Status', 'Plan', 'Start', 'End', 'Days left', 'Total due', 'Joined'],
      ...rows.map((m) => [m.member_code, m.name, m.phone || '', m.status, m.plan_name || '', m.start_date || '', m.end_date || '', m.days_left ?? '', m.total_due, m.joined_on]),
    ])
    toast('Members exported')
  }
  async function exportPayments() {
    const { data } = await supabase.from('payments').select('amount, mode, note, paid_on, members(name, member_code)').eq('gym_id', gym!.id).gte('paid_on', r!.from).order('paid_on')
    const rows = (data as any[]) || []
    downloadCsv(`${gym!.name}-payments.csv`, [['Date', 'Member ID', 'Name', 'Amount', 'Mode', 'Note'],
      ...rows.map((p) => [new Date(p.paid_on).toLocaleString('en-IN'), p.members?.member_code || '', p.members?.name || '', p.amount, p.mode, p.note || ''])])
    toast('Payments exported')
  }

  const profit = r ? Number(r.revenue) - Number(r.expenses) : 0
  const hours = r ? Array.from({ length: 17 }, (_, i) => i + 5).map((h) => ({ label: h <= 12 ? `${h}${h < 12 ? 'a' : 'p'}` : `${h - 12}p`, value: r.busy_hours.find((x) => x.hour === h)?.count || 0 })) : []
  const peak = hours.reduce((a, b) => (b.value > a.value ? b : a), { label: '-', value: 0 })

  return (
    <div>
      <PageHeader title="Reports" subtitle={r ? `${new Date(r.from).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })} → today` : 'Your gym in numbers'} icon={<BarChart3 className="h-6 w-6" />}
        action={<div className="hidden gap-2 sm:flex"><Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={exportMembers} disabled={!r}>Members CSV</Button><Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={exportPayments} disabled={!r}>Payments CSV</Button></div>} />
      <div className="rise mb-4"><Segmented value={months} onChange={setMonths} options={[{ value: '3', label: '3 months' }, { value: '6', label: '6 months' }, { value: '12', label: '12 months' }]} /></div>
      <ErrorNote msg={err} />
      {!r && !err ? <Spinner label="Crunching numbers…" /> : r && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { l: 'Revenue', v: Number(r.revenue), money: true, icon: IndianRupee, g: 'from-orange-400 to-pink-500' },
              { l: profit >= 0 ? 'Profit' : 'Loss', v: Math.abs(profit), money: true, icon: TrendingUp, g: profit >= 0 ? 'from-emerald-400 to-teal-600' : 'from-rose-400 to-red-600' },
              { l: 'New members', v: r.new_members, icon: UserPlus, g: 'from-violet-400 to-purple-600' },
              { l: 'Gym visits', v: r.visits, icon: Flame, g: 'from-sky-400 to-blue-600' },
            ].map((t, i) => (
              <div key={t.l} className="card card-hover mirror rise p-4" style={{ '--i': i } as CSSProperties}>
                <div className={`icon-tile mb-3 h-10 w-10 bg-gradient-to-br ${t.g}`}><t.icon className="h-5 w-5" /></div>
                <p className="text-[26px] font-extrabold leading-none tracking-tight">{t.money ? <CountUp value={t.v} format={rupees} /> : <CountUp value={t.v} />}</p>
                <p className="mt-1 text-[13px] font-bold text-ink-500">{t.l}</p>
              </div>
            ))}
          </div>

          <div className="card rise p-5" style={{ '--i': 4 } as CSSProperties}>
            <h2 className="text-lg font-extrabold">Revenue vs expenses</h2>
            <p className="mb-3 text-sm text-ink-500">Month by month</p>
            <BarChart data={r.monthly.map((m) => ({ label: m.month.split(' ')[0], value: Number(m.revenue), second: Number(m.expenses) }))} second firstLabel="Revenue" secondLabel="Expenses" format={rupees} height={210} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card rise p-5" style={{ '--i': 5 } as CSSProperties}>
              <h2 className="mb-3 text-lg font-extrabold">Revenue by plan</h2>
              <Donut data={r.by_plan.map((p) => ({ label: `${p.plan} (${p.count})`, value: Number(p.amount) }))} format={inr} />
            </div>
            <div className="card rise p-5" style={{ '--i': 6 } as CSSProperties}>
              <h2 className="mb-3 text-lg font-extrabold">Payment modes</h2>
              <Donut data={r.by_mode.map((p) => ({ label: p.mode.toUpperCase(), value: Number(p.amount) }))} format={inr} />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <div className="card rise p-5 lg:col-span-3" style={{ '--i': 7 } as CSSProperties}>
              <div className="mb-3 flex items-center justify-between">
                <div><h2 className="text-lg font-extrabold">Busy hours</h2><p className="text-sm text-ink-500">Check-ins in the last 30 days</p></div>
                <span className="chip bg-ink-900 py-1 text-white"><Clock className="h-3.5 w-3.5" /> Peak {peak.label}</span>
              </div>
              <BarChart data={hours} height={170} highlightLast={false} />
            </div>
            <div className="card rise p-5 lg:col-span-2" style={{ '--i': 8 } as CSSProperties}>
              <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Trophy className="h-5 w-5 text-amber-500" /> Most regular · 30 days</h2>
              {r.top_members.length === 0 ? <p className="text-sm text-ink-500">No check-ins yet.</p> : (
                <div className="space-y-2">
                  {r.top_members.map((m, i) => (
                    <Link key={m.id} to={`/app/members/${m.id}`} className="flex items-center gap-3 rounded-2xl bg-white/55 px-3 py-2 hover:bg-white/85">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ${i === 0 ? 'bg-amber-400 text-white' : i === 1 ? 'bg-slate-300 text-white' : i === 2 ? 'bg-orange-300 text-white' : 'bg-white text-ink-500'}`}>{i + 1}</span>
                      <p className="flex-1 truncate font-bold">{m.name} <span className="text-xs text-ink-400">{m.member_code}</span></p>
                      <span className="font-extrabold">{m.visits} <span className="text-xs font-bold text-ink-400">visits</span></span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card rise p-5" style={{ '--i': 9 } as CSSProperties}>
              <h2 className="mb-2 text-lg font-extrabold">New members</h2>
              <AreaChart data={r.monthly.map((m) => ({ label: m.month.split(' ')[0], value: m.joins }))} height={130} />
            </div>
            <div className="card rise p-5" style={{ '--i': 10 } as CSSProperties}>
              <h2 className="mb-3 text-lg font-extrabold">Expenses by category</h2>
              <Donut data={r.by_expense.map((e) => ({ label: EXPENSE_CATS[e.category]?.label || e.category, value: Number(e.amount) }))} format={inr} />
            </div>
          </div>
          <div className="flex gap-2 sm:hidden">
            <Button variant="secondary" className="flex-1" size="sm" icon={<Download className="h-4 w-4" />} onClick={exportMembers}>Members CSV</Button>
            <Button variant="secondary" className="flex-1" size="sm" icon={<Download className="h-4 w-4" />} onClick={exportPayments}>Payments CSV</Button>
          </div>
        </div>
      )}
    </div>
  )
}
