import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, MessageCircle, Search, UserPlus, Users } from 'lucide-react'
import { supabase, type MemberOverview } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, inr, waLink } from '../lib/format'
import { Avatar, Button, Empty, PageHeader, Segmented, Spinner, StatusBadge } from '../components/ui'
import { reminderText } from './Dashboard'

type Filter = 'all' | 'active' | 'expiring' | 'expired' | 'due' | 'no_plan' | 'inactive'

export default function Members() {
  const { gym } = useGym()
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState<MemberOverview[] | null>(null)
  const [q, setQ] = useState('')
  const filter = (params.get('f') as Filter) || 'all'

  useEffect(() => {
    if (!gym) return
    supabase.from('member_overview').select('*').eq('gym_id', gym.id).order('created_at', { ascending: false })
      .then(({ data }) => setRows((data as MemberOverview[]) || []))
  }, [gym])

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, active: 0, expiring: 0, expired: 0, due: 0, no_plan: 0, inactive: 0 }
    for (const r of rows || []) {
      if (r.is_active) c.all++
      c[r.status as Filter]++
      if (r.total_due > 0) c.due++
    }
    return c
  }, [rows])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows || []).filter((r) => {
      if (filter === 'all' && !r.is_active) return false
      if (filter === 'due' && !(r.total_due > 0)) return false
      if (!['all', 'due'].includes(filter) && r.status !== filter) return false
      if (!s) return true
      return r.name.toLowerCase().includes(s) || r.member_code.toLowerCase().includes(s) || (r.phone || '').includes(s)
    }).sort((a, b) => filter === 'expiring' || filter === 'expired' ? (a.end_date || '').localeCompare(b.end_date || '') : 0)
  }, [rows, q, filter])

  return (
    <div className="rise">
      <PageHeader title="Members" subtitle={`${counts.all} active profiles`} icon={<Users className="h-6 w-6" />}
        action={<Link to="/app/members/new"><Button icon={<UserPlus className="h-4 w-4" />}>Add</Button></Link>} />

      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" />
        <input className="input pl-10" placeholder="Search name, member ID or phone" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="mb-4">
        <Segmented<Filter> value={filter} onChange={(v) => setParams(v === 'all' ? {} : { f: v }, { replace: true })}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'active', label: 'Active', count: counts.active },
            { value: 'expiring', label: 'Expiring', count: counts.expiring },
            { value: 'expired', label: 'Expired', count: counts.expired },
            { value: 'due', label: 'Dues', count: counts.due },
            { value: 'no_plan', label: 'No plan', count: counts.no_plan },
            { value: 'inactive', label: 'Inactive', count: counts.inactive },
          ]} />
      </div>

      {!rows ? <Spinner /> : list.length === 0 ? (
        <div className="card">
          <Empty icon={<Users className="h-6 w-6" />} title={rows.length ? 'No members match' : 'Add your first member'}
            text={rows.length ? 'Try a different search or filter.' : 'Member ID is generated automatically. Assign a plan and record payment in one step.'}
            action={!rows.length && <Link to="/app/members/new"><Button icon={<UserPlus className="h-4 w-4" />}>Add member</Button></Link>} />
        </div>
      ) : (
        <div className="card divide-y divide-white/70 overflow-hidden">
          {list.map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/60">
              <Link to={`/app/members/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={m.name} url={m.photo_url} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-bold">{m.name}</p>
                    <span className="shrink-0 rounded-md bg-ink-100 px-1.5 py-0.5 text-[11px] font-bold text-ink-600">{m.member_code}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-ink-500">
                    {m.plan_name ? `${m.plan_name} · ${m.days_left! < 0 ? 'ended' : 'till'} ${fmtDate(m.end_date)}` : 'No membership yet'}
                    {m.total_due > 0 && <span className="font-semibold text-red-600"> · Due {inr(m.total_due)}</span>}
                  </p>
                </div>
              </Link>
              <div className="hidden sm:block"><StatusBadge status={m.status} /></div>
              {(m.status === 'expiring' || m.status === 'expired') && m.phone ? (
                <a href={waLink(m.phone, reminderText(m, gym!.name))} target="_blank" rel="noreferrer"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <MessageCircle className="h-[18px] w-[18px]" />
                </a>
              ) : (
                <span className="sm:hidden"><StatusBadge status={m.status} /></span>
              )}
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-ink-300 sm:block" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
