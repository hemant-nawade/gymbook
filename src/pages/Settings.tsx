import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Crown, IdCard, LogOut, MessageCircle, Settings as SettingsIcon, Sparkles, Trash2 } from 'lucide-react'
import { errMsg, PUBLIC_URL, supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { Button, ErrorNote, Field, PageHeader, toast } from '../components/ui'

export default function SettingsPage() {
  const { gym, refreshGym, signOut, session, role } = useGym()
  const navigate = useNavigate()
  const [f, setF] = useState({ name: '', phone: '', email: '', city: '', address: '', gst_number: '', open_time: '', close_time: '', member_prefix: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [demoBusy, setDemoBusy] = useState<'' | 'load' | 'clear'>('')

  useEffect(() => {
    if (gym) setF({
      name: gym.name, phone: gym.phone || '', email: gym.email || '', city: gym.city || '', address: gym.address || '',
      gst_number: gym.gst_number || '', open_time: gym.open_time || '', close_time: gym.close_time || '', member_prefix: gym.member_prefix,
    })
  }, [gym])
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    const { error } = await supabase.from('gyms').update({
      ...f, member_prefix: f.member_prefix.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'M',
      email: f.email || null, gst_number: f.gst_number || null,
    }).eq('id', gym!.id)
    setBusy(false)
    if (error) return setErr(errMsg(error))
    await refreshGym(); toast('Settings saved')
  }

  const portalUrl = `${PUBLIC_URL}/portal?gym=${gym?.code}`
  const canEdit = role === 'owner' || role === 'manager'

  return (
    <div className="rise mx-auto max-w-2xl space-y-5">
      <PageHeader title="Settings" subtitle={session?.user.email} icon={<SettingsIcon className="h-6 w-6" />} />

      {role === 'owner' && (
        <div className="glass-dark mirror-auto rise rounded-[24px] p-5">
          <div className="flex items-start gap-3">
            <div className="icon-tile h-11 w-11 shrink-0 bg-[linear-gradient(135deg,#FF7A3D,#E8407A_60%,#8B5CF6)]"><Sparkles className="h-5 w-5" /></div>
            <div className="flex-1">
              <p className="font-extrabold">Demo data</p>
              <p className="text-sm text-white/70">Load 25 sample members with 6 months of payments, attendance, enquiries and expenses — perfect for a presentation. Remove it anytime with one click.</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="glass" loading={demoBusy === 'load'} icon={<Sparkles className="h-4 w-4" />} onClick={async () => {
              setDemoBusy('load')
              const { data, error } = await supabase.rpc('seed_demo_data', { p_gym: gym!.id })
              setDemoBusy('')
              if (error) return toast(errMsg(error), 'err')
              toast(`Demo loaded: ${(data as { members: number }).members} members 🎉`); navigate('/app')
            }}>Load demo data</Button>
            <Button variant="glass" loading={demoBusy === 'clear'} icon={<Trash2 className="h-4 w-4" />} onClick={async () => {
              if (!confirm('Remove all demo members, payments, attendance, enquiries and expenses? Your real data stays.')) return
              setDemoBusy('clear')
              const { error } = await supabase.rpc('clear_demo_data', { p_gym: gym!.id })
              setDemoBusy('')
              if (error) return toast(errMsg(error), 'err')
              toast('Demo data removed')
            }}>Remove demo data</Button>
          </div>
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><IdCard className="h-5 w-5" /></div>
          <div className="flex-1">
            <p className="font-bold">Member portal</p>
            <p className="text-sm text-ink-500">Members log in with gym code <b className="text-ink-800">{gym?.code}</b> + their member ID + PIN</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/55 p-2 pl-3.5">
          <p className="flex-1 truncate text-sm font-medium text-ink-700">{portalUrl}</p>
          <Button size="sm" variant="secondary" icon={<Copy className="h-3.5 w-3.5" />}
            onClick={() => { navigator.clipboard?.writeText(portalUrl); toast('Link copied') }}>Copy</Button>
        </div>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Check your ${gym?.name} membership, payments & attendance:\n${portalUrl}\nGym code: ${gym?.code}`)}`}
          target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
          <MessageCircle className="h-4 w-4" /> Share portal link on WhatsApp
        </a>
      </div>

      <Link to="/app/subscription" className="card flex items-center gap-3 p-5 lg:hidden">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Crown className="h-5 w-5" /></div>
        <div className="flex-1"><p className="font-bold">FitDesk subscription</p><p className="text-sm capitalize text-ink-500">{gym?.plan === 'trial' ? 'Free trial' : `${gym?.tier} plan`}</p></div>
      </Link>

      <form onSubmit={save} className="card space-y-4 p-5">
        <h2 className="font-bold">Gym profile</h2>
        <fieldset disabled={!canEdit} className="space-y-4">
          <Field label="Gym name"><input className="input" required value={f.name} onChange={set('name')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
            <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
            <Field label="City"><input className="input" value={f.city} onChange={set('city')} /></Field>
            <Field label="Address / area"><input className="input" value={f.address} onChange={set('address')} /></Field>
            <Field label="Opens at"><input className="input" type="time" value={f.open_time} onChange={set('open_time')} /></Field>
            <Field label="Closes at"><input className="input" type="time" value={f.close_time} onChange={set('close_time')} /></Field>
            <Field label="GST number"><input className="input" value={f.gst_number} onChange={set('gst_number')} placeholder="optional" /></Field>
            <Field label="Member ID prefix" hint={`New members get IDs like ${(f.member_prefix || 'M').toUpperCase()}0001`}>
              <input className="input uppercase" maxLength={4} value={f.member_prefix} onChange={set('member_prefix')} />
            </Field>
          </div>
        </fieldset>
        <ErrorNote msg={err} />
        {canEdit && <Button type="submit" loading={busy} className="w-full sm:w-auto">Save changes</Button>}
      </form>

      <Button variant="secondary" className="w-full" icon={<LogOut className="h-4 w-4" />} onClick={async () => { await signOut(); navigate('/') }}>Log out</Button>
      <p className="pb-4 text-center text-xs text-ink-400">FitDesk v1.0</p>
    </div>
  )
}
