import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpRight, CakeSlice, CalendarCheck, ChevronRight, Flame, IndianRupee, MessageCircle, PhoneCall, TrendingUp, UserPlus, Users,
} from 'lucide-react'
import { supabase, type MemberOverview } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, inr, waLink } from '../lib/format'
import { Avatar, CountUp, Ring, Spinner, StatusBadge } from '../components/ui'
import { AreaChart, BarChart } from '../components/charts'

type Stats = {
  total_members: number; active: number; expiring: number; expired: number; no_plan: number
  today_checkins: number; month_revenue: number; month_expenses?: number; month_profit?: number; today_revenue: number
  total_due: number; new_this_month: number; open_enquiries?: number; followups_today?: number
  birthdays?: { id: string; name: string; phone: string | null; photo_url: string | null; member_code: string }[]
  revenue_6m: { month: string; amount: number; expenses?: number }[]
  checkins_7d?: { day: string; count: number }[]
}

export function reminderText(m: MemberOverview, gymName: string) {
  const d = m.days_left ?? 0
  const when = d < 0 ? `expired on ${fmtDate(m.end_date)}` : d === 0 ? 'expires today' : `expires on ${fmtDate(m.end_date)} (${d} day${d === 1 ? '' : 's'} left)`
  const due = m.total_due > 0 ? ` Pending amount: ${inr(m.total_due)}.` : ''
  return `Hi ${m.name.split(' ')[0]}, your ${m.plan_name ?? ''} membership at ${gymName} ${when}.${due} Please renew to keep training without a break 💪\nMember ID: ${m.member_code}`
}

const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

export default function Dashboard() {
  const { gym } = useGym()
  const [stats, setStats] = useState<Stats | null>(null)
  const [renewals, setRenewals] = useState<MemberOverview[]>([])

  useEffect(() => {
    if (!gym) return
    supabase.rpc('dashboard_stats', { p_gym: gym.id }).then(({ data }) => setStats(data as Stats))
    supabase.from('member_overview').select('*').eq('gym_id', gym.id).in('status', ['expiring', 'expired'])
      .gte('days_left', -15).order('end_date').limit(6)
      .then(({ data }) => setRenewals((data as MemberOverview[]) || []))
  }, [gym])

  if (!stats) return <Spinner className="min-h-[60vh]" label="Warming up your dashboard…" />
  const hour = new Date().getHours()
  const profit = stats.month_profit ?? stats.month_revenue
  const rev6 = stats.revenue_6m.map((r) => ({ label: r.month, value: Number(r.amount), second: Number(r.expenses || 0) }))
  const lastMonth = rev6.length > 1 ? rev6[rev6.length - 2].value : 0
  const growth = lastMonth > 0 ? Math.round(((rev6[rev6.length - 1].value - lastMonth) / lastMonth) * 100) : null

  const tiles = [
    { label: 'Active members', value: stats.active, icon: Users, g: 'from-emerald-400 to-teal-500', to: '/app/members?f=active' },
    { label: 'Expiring · 7 days', value: stats.expiring, icon: AlertTriangle, g: 'from-amber-400 to-orange-500', to: '/app/members?f=expiring' },
    { label: 'Expired', value: stats.expired, icon: Flame, g: 'from-rose-400 to-red-500', to: '/app/members?f=expired' },
    { label: 'Pending dues', value: Number(stats.total_due), money: true, icon: IndianRupee, g: 'from-violet-400 to-purple-600', to: '/app/members?f=due' },
    { label: 'Checked in today', value: stats.today_checkins, icon: CalendarCheck, g: 'from-sky-400 to-blue-500', to: '/app/checkin' },
    { label: 'Open enquiries', value: stats.open_enquiries ?? 0, icon: PhoneCall, g: 'from-pink-400 to-fuchsia-500', to: '/app/enquiries' },
  ]

  return (
    <div className="space-y-5">
      <div className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-ink-400">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">
            {hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, <span className="gradient-text">champ</span> 💪
          </h1>
        </div>
        <div className="hidden gap-2 sm:flex">
          <Link to="/app/checkin" className="glass inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold"><CalendarCheck className="h-4 w-4 text-sky-500" /> Check-in</Link>
          <Link to="/app/members/new" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-ink-900 px-4 text-sm font-bold text-white shadow-lg"><UserPlus className="h-4 w-4" /> Add member</Link>
        </div>
      </div>

      {/* HERO */}
      <div className="glass-hero mirror-auto rise p-5 sm:p-6" style={{ '--i': 1 } as CSSProperties}>
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-2xl" />
        <div className="relative grid items-center gap-6 md:grid-cols-[1.2fr_1fr_auto]">
          <div>
            <p className="text-sm font-bold text-white/80">Revenue this month</p>
            <p className="mt-1 text-[42px] font-extrabold leading-none tracking-tight"><CountUp value={Number(stats.month_revenue)} format={rupees} /></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="chip bg-white/20 py-1 text-white backdrop-blur"><TrendingUp className="h-3.5 w-3.5" /> Profit <CountUp value={Number(profit)} format={rupees} /></span>
              {growth !== null && <span className="chip bg-white/20 py-1 text-white backdrop-blur"><ArrowUpRight className="h-3.5 w-3.5" /> {growth >= 0 ? '+' : ''}{growth}% vs last month</span>}
              <span className="chip bg-white/20 py-1 text-white backdrop-blur">Today {rupees(Number(stats.today_revenue))}</span>
            </div>
          </div>
          <div className="hidden md:block">
            <AreaChart data={rev6.map((r) => ({ label: r.label, value: r.value }))} height={110} format={rupees} color="#ffffff" light />
          </div>
          <div className="flex items-center gap-4 md:flex-col">
            <Ring value={stats.active} max={Math.max(1, stats.total_members)} size={104} stroke={11} color="#fff" track="rgba(255,255,255,.25)">
              <span className="text-2xl font-extrabold"><CountUp value={stats.active} /></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">active</span>
            </Ring>
            <p className="text-sm font-semibold text-white/85 md:text-center">{stats.total_members} total · {stats.new_this_month} joined this month</p>
          </div>
        </div>
      </div>

      {/* TILES */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map(({ label, value, icon: Icon, g, to, money }, i) => (
          <Link key={label} to={to} className="card card-hover mirror rise p-4" style={{ '--i': i + 2 } as CSSProperties}>
            <div className={`icon-tile mb-3 h-10 w-10 bg-gradient-to-br ${g}`}><Icon className="h-5 w-5" /></div>
            <p className="text-[26px] font-extrabold leading-none tracking-tight">{money ? <CountUp value={value} format={rupees} /> : <CountUp value={value} />}</p>
            <p className="mt-1 text-[13px] font-bold text-ink-500">{label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="card rise p-5 lg:col-span-3" style={{ '--i': 8 } as CSSProperties}>
          <div className="mb-3 flex items-center justify-between">
            <div><h2 className="text-lg font-extrabold">Revenue vs expenses</h2><p className="text-sm text-ink-500">Last 6 months · tap a bar</p></div>
            <Link to="/app/reports" className="chip bg-white/80 py-1 text-ink-700">Reports <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          <BarChart data={rev6} second firstLabel="Revenue" secondLabel="Expenses" format={rupees} height={190} />
        </div>
        <div className="card rise p-5 lg:col-span-2" style={{ '--i': 9 } as CSSProperties}>
          <div className="mb-3"><h2 className="text-lg font-extrabold">Gym traffic</h2><p className="text-sm text-ink-500">Check-ins · last 7 days</p></div>
          <BarChart data={(stats.checkins_7d || []).map((d) => ({ label: d.day, value: d.count }))} height={190} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="card rise p-5 lg:col-span-3" style={{ '--i': 10 } as CSSProperties}>
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Renewals due</h2>
            <Link to="/app/members?f=expiring" className="text-sm font-bold text-brand-600">See all</Link>
          </div>
          <p className="mb-3 text-sm text-ink-500">One tap WhatsApp reminder</p>
          {renewals.length === 0 ? (
            <p className="rounded-2xl bg-white/60 px-4 py-8 text-center text-sm font-semibold text-ink-500">No renewals due right now 🎉</p>
          ) : (
            <div className="space-y-2">
              {renewals.map((m, i) => (
                <div key={m.id} className="rise flex items-center gap-3 rounded-2xl bg-white/55 px-3 py-2.5 transition hover:bg-white/85" style={{ '--i': i } as CSSProperties}>
                  <Link to={`/app/members/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={m.name} url={m.photo_url} size={40} />
                    <div className="min-w-0">
                      <p className="truncate font-bold">{m.name}</p>
                      <p className="text-xs font-medium text-ink-500">{m.plan_name} · ends {fmtDate(m.end_date)}</p>
                    </div>
                  </Link>
                  <StatusBadge status={m.status} />
                  {m.phone && (
                    <a href={waLink(m.phone, reminderText(m, gym!.name))} target="_blank" rel="noreferrer"
                      className="icon-tile h-9 w-9 shrink-0 bg-gradient-to-br from-emerald-400 to-green-600" title="WhatsApp reminder">
                      <MessageCircle className="h-[18px] w-[18px]" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-2">
          <div className="card rise p-5" style={{ '--i': 11 } as CSSProperties}>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><CakeSlice className="h-5 w-5 text-pink-500" /> Birthdays today</h2>
            {(stats.birthdays || []).length === 0 ? <p className="text-sm text-ink-500">No birthdays today.</p> : (
              <div className="space-y-2">
                {stats.birthdays!.map((b) => (
                  <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-white/55 px-3 py-2">
                    <Avatar name={b.name} url={b.photo_url} size={36} />
                    <p className="flex-1 truncate font-bold">{b.name}</p>
                    {b.phone && <a href={waLink(b.phone, `Happy Birthday ${b.name.split(' ')[0]}! 🎂🎉 Wishing you a strong and healthy year ahead — from all of us at ${gym!.name} 💪`)} target="_blank" rel="noreferrer" className="chip bg-pink-100 py-1 text-pink-700">Wish 🎉</a>}
                  </div>
                ))}
              </div>
            )}
          </div>
          <Link to="/app/enquiries" className="card card-hover mirror rise flex items-center gap-4 p-5" style={{ '--i': 12 } as CSSProperties}>
            <div className="icon-tile h-12 w-12 bg-gradient-to-br from-pink-400 to-fuchsia-500"><PhoneCall className="h-5 w-5" /></div>
            <div className="flex-1">
              <p className="text-lg font-extrabold">{stats.followups_today ?? 0} follow-up{stats.followups_today === 1 ? '' : 's'} due</p>
              <p className="text-sm text-ink-500">{stats.open_enquiries ?? 0} open enquiries — convert them to members</p>
            </div>
            <ChevronRight className="h-5 w-5 text-ink-400" />
          </Link>
        </div>
      </div>
    </div>
  )
}
