import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarCheck, ChevronRight, IndianRupee, MessageCircle, UserPlus, Users, Wallet } from 'lucide-react'
import { supabase, type MemberOverview } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, inr, waLink } from '../lib/format'
import { Avatar, Spinner, StatusBadge } from '../components/ui'

type Stats = {
  total_members: number; active: number; expiring: number; expired: number; no_plan: number
  today_checkins: number; month_revenue: number; today_revenue: number; total_due: number; new_this_month: number
  revenue_6m: { month: string; amount: number }[]
}

export function reminderText(m: MemberOverview, gymName: string) {
  const d = m.days_left ?? 0
  const when = d < 0 ? `expired on ${fmtDate(m.end_date)}` : d === 0 ? 'expires today' : `expires on ${fmtDate(m.end_date)} (${d} day${d === 1 ? '' : 's'} left)`
  const due = m.total_due > 0 ? ` Pending amount: ${inr(m.total_due)}.` : ''
  return `Hi ${m.name.split(' ')[0]}, your ${m.plan_name ?? ''} membership at ${gymName} ${when}.${due} Please renew to keep training without a break 💪\nMember ID: ${m.member_code}`
}

export default function Dashboard() {
  const { gym } = useGym()
  const [stats, setStats] = useState<Stats | null>(null)
  const [renewals, setRenewals] = useState<MemberOverview[]>([])

  useEffect(() => {
    if (!gym) return
    supabase.rpc('dashboard_stats', { p_gym: gym.id }).then(({ data }) => setStats(data as Stats))
    supabase.from('member_overview').select('*').eq('gym_id', gym.id).in('status', ['expiring', 'expired'])
      .gte('days_left', -15).order('end_date').limit(8)
      .then(({ data }) => setRenewals((data as MemberOverview[]) || []))
  }, [gym])

  if (!stats) return <Spinner />
  const max = Math.max(1, ...stats.revenue_6m.map((r) => Number(r.amount)))
  const hour = new Date().getHours()

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-400">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'} 👋</p>
          <h1 className="text-2xl font-extrabold tracking-tight">{gym?.name}</h1>
        </div>
        <div className="flex gap-2">
          <Link to="/app/checkin" className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 text-sm font-semibold">
            <CalendarCheck className="h-4 w-4 text-sky-500" /> Check-in
          </Link>
          <Link to="/app/members/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-3.5 text-sm font-semibold text-white">
            <UserPlus className="h-4 w-4" /> Add member
          </Link>
        </div>
      </div>

      {/* Hero stat */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-600 p-5 text-white">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-sm font-medium text-white/80">This month</p>
            <p className="mt-1 text-[28px] font-extrabold leading-none">{inr(stats.month_revenue)}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-white/80">Today</p>
            <p className="mt-1 text-[28px] font-extrabold leading-none">{inr(stats.today_revenue)}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-white/80">Active members</p>
            <p className="mt-1 text-[28px] font-extrabold leading-none">{stats.active}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-white/80">Checked in today</p>
            <p className="mt-1 text-[28px] font-extrabold leading-none">{stats.today_checkins}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total members', value: stats.total_members, icon: Users, c: 'text-ink-700 bg-ink-100', to: '/app/members' },
          { label: 'Expiring in 7 days', value: stats.expiring, icon: AlertTriangle, c: 'text-amber-600 bg-amber-50', to: '/app/members?f=expiring' },
          { label: 'Expired', value: stats.expired, icon: AlertTriangle, c: 'text-red-600 bg-red-50', to: '/app/members?f=expired' },
          { label: 'Pending dues', value: inr(stats.total_due), icon: IndianRupee, c: 'text-violet-600 bg-violet-50', to: '/app/members?f=due' },
        ].map(({ label, value, icon: Icon, c, to }) => (
          <Link key={label} to={to} className="card p-4 transition hover:-translate-y-0.5">
            <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${c}`}><Icon className="h-[18px] w-[18px]" /></div>
            <p className="text-2xl font-extrabold">{value}</p>
            <p className="text-[13px] font-medium text-ink-500">{label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-3">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-bold">Renewals due</h2>
            <Link to="/app/members?f=expiring" className="text-sm font-semibold text-brand-600">See all</Link>
          </div>
          <p className="mb-3 text-sm text-ink-500">Send a WhatsApp reminder in one tap</p>
          {renewals.length === 0 ? (
            <p className="rounded-xl bg-ink-50 px-4 py-6 text-center text-sm text-ink-500">No renewals due right now 🎉</p>
          ) : (
            <div className="-mx-2 divide-y divide-ink-100">
              {renewals.map((m) => (
                <div key={m.id} className="flex items-center gap-3 px-2 py-2.5">
                  <Link to={`/app/members/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={m.name} url={m.photo_url} size={40} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{m.name}</p>
                      <p className="text-xs text-ink-500">{m.plan_name} · ends {fmtDate(m.end_date)}</p>
                    </div>
                  </Link>
                  <StatusBadge status={m.status} />
                  {m.phone && (
                    <a href={waLink(m.phone, reminderText(m, gym!.name))} target="_blank" rel="noreferrer"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600" title="WhatsApp reminder">
                      <MessageCircle className="h-[18px] w-[18px]" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold">Revenue · last 6 months</h2>
            <Wallet className="h-4 w-4 text-ink-400" />
          </div>
          <div className="flex h-44 items-end gap-2.5">
            {stats.revenue_6m.map((r, i) => {
              const last = i === stats.revenue_6m.length - 1
              return (
                <div key={r.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-semibold text-ink-500">{Number(r.amount) > 0 ? inr(r.amount).replace('₹', '') : ''}</span>
                  <div className={`w-full rounded-lg ${last ? 'bg-brand-500' : 'bg-brand-100'}`}
                    style={{ height: `${Math.max(4, (Number(r.amount) / max) * 100)}%` }} />
                  <span className={`text-xs font-semibold ${last ? 'text-ink-800' : 'text-ink-400'}`}>{r.month}</span>
                </div>
              )
            })}
          </div>
          <Link to="/app/payments" className="mt-4 flex items-center justify-between rounded-xl bg-ink-50 px-3.5 py-2.5 text-sm font-semibold">
            {stats.new_this_month} new member{stats.new_this_month === 1 ? '' : 's'} this month <ChevronRight className="h-4 w-4 text-ink-400" />
          </Link>
        </div>
      </div>
    </div>
  )
}
