import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, MessageCircle, Phone, PhoneCall, Plus, UserCheck, X } from 'lucide-react'
import { errMsg, supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { fmtDate, todayISO, waLink } from '../lib/format'
import { Avatar, Button, Empty, ErrorNote, Field, Modal, PageHeader, Segmented, Spinner, toast } from '../components/ui'

export type Enquiry = {
  id: string; gym_id: string; name: string; phone: string | null; source: string; interested_plan: string | null
  note: string | null; follow_up_on: string | null; status: 'new' | 'follow_up' | 'joined' | 'lost'; member_id: string | null; created_at: string
}
type Filter = 'open' | 'today' | 'joined' | 'lost' | 'all'
const SOURCES = [['walk_in', 'Walk-in'], ['call', 'Phone call'], ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'], ['referral', 'Referral'], ['other', 'Other']] as const
const srcLabel = (s: string) => SOURCES.find((x) => x[0] === s)?.[1] || s
const STATUS: Record<Enquiry['status'], { label: string; cls: string }> = {
  new: { label: 'New', cls: 'bg-sky-100 text-sky-700' },
  follow_up: { label: 'Follow-up', cls: 'bg-amber-100 text-amber-800' },
  joined: { label: 'Joined', cls: 'bg-emerald-100 text-emerald-700' },
  lost: { label: 'Lost', cls: 'bg-ink-100 text-ink-500' },
}
const blank = { name: '', phone: '', source: 'walk_in', interested_plan: '', note: '', follow_up_on: '' }

export default function Enquiries() {
  const { gym } = useGym()
  const navigate = useNavigate()
  const [rows, setRows] = useState<Enquiry[] | null>(null)
  const [filter, setFilter] = useState<Filter>('open')
  const [edit, setEdit] = useState<(typeof blank & { id?: string; status?: Enquiry['status'] }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [plans, setPlans] = useState<string[]>([])

  const load = useCallback(async () => {
    if (!gym) return
    const { data, error } = await supabase.from('enquiries').select('*').eq('gym_id', gym.id).order('created_at', { ascending: false })
    if (error) { setRows([]); setErr('Enquiries need the v2 database update (schema_v2.sql).'); return }
    setRows((data as Enquiry[]) || [])
  }, [gym])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (gym) supabase.from('plans').select('name').eq('gym_id', gym.id).eq('is_active', true).order('price').then(({ data }) => setPlans(((data as { name: string }[]) || []).map((p) => p.name)))
  }, [gym])

  const today = todayISO()
  const counts = useMemo(() => {
    const c = { open: 0, today: 0, joined: 0, lost: 0, all: 0 }
    for (const r of rows || []) {
      c.all++
      if (r.status === 'new' || r.status === 'follow_up') { c.open++; if (r.follow_up_on && r.follow_up_on <= today) c.today++ }
      if (r.status === 'joined') c.joined++
      if (r.status === 'lost') c.lost++
    }
    return c
  }, [rows, today])
  const list = (rows || []).filter((r) => {
    const open = r.status === 'new' || r.status === 'follow_up'
    if (filter === 'open') return open
    if (filter === 'today') return open && !!r.follow_up_on && r.follow_up_on <= today
    if (filter === 'joined') return r.status === 'joined'
    if (filter === 'lost') return r.status === 'lost'
    return true
  })

  async function save() {
    if (!edit || !gym) return
    setBusy(true); setErr(null)
    const row = {
      gym_id: gym.id, name: edit.name.trim(), phone: edit.phone.trim() || null, source: edit.source,
      interested_plan: edit.interested_plan || null, note: edit.note || null, follow_up_on: edit.follow_up_on || null,
      status: edit.status || (edit.follow_up_on ? 'follow_up' : 'new'),
    }
    const { error } = edit.id ? await supabase.from('enquiries').update(row).eq('id', edit.id) : await supabase.from('enquiries').insert(row)
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(edit.id ? 'Enquiry updated' : 'Enquiry saved'); setEdit(null); load()
  }
  async function setStatus(e: Enquiry, status: Enquiry['status']) {
    const { error } = await supabase.from('enquiries').update({ status }).eq('id', e.id)
    if (error) return toast(errMsg(error), 'err')
    toast(status === 'lost' ? 'Marked as lost' : 'Updated'); load()
  }
  function convert(e: Enquiry) {
    navigate(`/app/members/new?enquiry=${e.id}&name=${encodeURIComponent(e.name)}&phone=${encodeURIComponent(e.phone || '')}`)
  }

  return (
    <div>
      <PageHeader title="Enquiries" subtitle="Walk-ins & leads — follow up, convert, grow" icon={<PhoneCall className="h-6 w-6" />}
        action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => { setErr(null); setEdit({ ...blank, follow_up_on: today }) }}>New</Button>} />
      <div className="rise mb-4"><Segmented<Filter> value={filter} onChange={setFilter} options={[
        { value: 'open', label: 'Open', count: counts.open }, { value: 'today', label: 'Follow-up due', count: counts.today },
        { value: 'joined', label: 'Joined', count: counts.joined }, { value: 'lost', label: 'Lost', count: counts.lost }, { value: 'all', label: 'All', count: counts.all },
      ]} /></div>
      {err && !edit && <div className="mb-3"><ErrorNote msg={err} /></div>}
      {!rows ? <Spinner /> : list.length === 0 ? (
        <div className="card"><Empty icon={<PhoneCall className="h-7 w-7" />} title="No enquiries here" text="Someone asked about joining? Save them here and never miss a follow-up."
          action={<Button onClick={() => setEdit({ ...blank, follow_up_on: today })}>Add enquiry</Button>} /></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((e, i) => {
            const due = (e.status === 'new' || e.status === 'follow_up') && e.follow_up_on && e.follow_up_on <= today
            return (
              <div key={e.id} className="card card-hover rise p-4" style={{ '--i': i } as CSSProperties}>
                <div className="flex items-start gap-3">
                  <Avatar name={e.name} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-[16px] font-extrabold">{e.name}</p>
                      <span className={`chip ${STATUS[e.status].cls}`}>{STATUS[e.status].label}</span>
                    </div>
                    <p className="text-xs font-semibold text-ink-500">{srcLabel(e.source)}{e.interested_plan && ` · wants ${e.interested_plan}`} · {fmtDate(e.created_at)}</p>
                    {e.note && <p className="mt-1.5 text-sm text-ink-700">“{e.note}”</p>}
                    {e.follow_up_on && e.status !== 'joined' && e.status !== 'lost' && (
                      <p className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${due ? 'bg-red-100 text-red-700' : 'bg-white/70 text-ink-600'}`}>
                        <CalendarClock className="h-3.5 w-3.5" /> Follow up {e.follow_up_on === today ? 'today' : fmtDate(e.follow_up_on)}
                      </p>
                    )}
                  </div>
                  <button onClick={() => { setErr(null); setEdit({ id: e.id, name: e.name, phone: e.phone || '', source: e.source, interested_plan: e.interested_plan || '', note: e.note || '', follow_up_on: e.follow_up_on || '', status: e.status }) }}
                    className="rounded-xl px-2 py-1 text-xs font-bold text-ink-500 hover:bg-white/70">Edit</button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {e.phone && <a href={`tel:${e.phone}`} className="chip bg-white/80 py-1.5 text-ink-700"><Phone className="h-3.5 w-3.5" /> Call</a>}
                  {e.phone && <a href={waLink(e.phone, `Hi ${e.name.split(' ')[0]}, thanks for visiting ${gym?.name}! 💪 Come for a free trial session anytime. Any questions about plans — just reply here.`)} target="_blank" rel="noreferrer" className="chip bg-emerald-100 py-1.5 text-emerald-700"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>}
                  {e.status !== 'joined' && <button onClick={() => convert(e)} className="chip bg-ink-900 py-1.5 text-white"><UserCheck className="h-3.5 w-3.5" /> Make member</button>}
                  {(e.status === 'new' || e.status === 'follow_up') && <button onClick={() => setStatus(e, 'lost')} className="chip bg-white/80 py-1.5 text-ink-500"><X className="h-3.5 w-3.5" /> Lost</button>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit enquiry' : 'New enquiry'}
        footer={<Button className="w-full" size="lg" onClick={save} loading={busy} disabled={!edit?.name.trim()}>Save enquiry</Button>}>
        {edit && (
          <div className="space-y-4">
            <Field label="Name *"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. Saurabh Kale" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mobile"><input className="input" type="tel" inputMode="tel" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="10-digit" /></Field>
              <Field label="Source">
                <select className="input" value={edit.source} onChange={(e) => setEdit({ ...edit, source: e.target.value })}>
                  {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Interested in">
                <select className="input" value={edit.interested_plan} onChange={(e) => setEdit({ ...edit, interested_plan: e.target.value })}>
                  <option value="">—</option>{plans.map((p) => <option key={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="Follow up on"><input className="input" type="date" value={edit.follow_up_on} onChange={(e) => setEdit({ ...edit, follow_up_on: e.target.value })} /></Field>
            </div>
            <Field label="Note"><input className="input" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} placeholder="Morning batch, budget, goal…" /></Field>
            {edit.id && (
              <Field label="Status">
                <select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as Enquiry['status'] })}>
                  {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
                </select>
              </Field>
            )}
            <ErrorNote msg={err} />
          </div>
        )}
      </Modal>
    </div>
  )
}
