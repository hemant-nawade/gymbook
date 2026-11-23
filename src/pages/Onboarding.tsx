import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dumbbell, LogOut } from 'lucide-react'
import { errMsg, supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { Button, ErrorNote, Field } from '../components/ui'

export default function Onboarding() {
  const { refreshGym, signOut, session } = useGym()
  const navigate = useNavigate()
  const [f, setF] = useState({ owner: '', name: '', phone: '', city: '', address: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('create_gym', {
      p_name: f.name, p_phone: f.phone, p_city: f.city, p_address: f.address, p_owner_name: f.owner,
    })
    if (error) { setErr(errMsg(error)); setBusy(false); return }
    await refreshGym()
    navigate('/app', { replace: true })
  }

  return (
    <div className="safe-top flex min-h-full flex-col items-center justify-center px-4 py-6">
      <div className="glass-strong rise w-full max-w-md rounded-[30px] px-6 py-7">
        <div className="flex items-center justify-between">
          <div className="icon-tile mirror-auto relative h-11 w-11 overflow-hidden bg-[linear-gradient(135deg,#FF7A3D,#E8407A_60%,#8B5CF6)]"><Dumbbell className="h-5 w-5" /></div>
          <button onClick={signOut} className="flex items-center gap-1 text-sm font-semibold text-ink-500"><LogOut className="h-4 w-4" /> Log out</button>
        </div>
        <h1 className="mt-6 text-[28px] font-extrabold tracking-tight">Set up your gym</h1>
        <p className="mt-1 text-ink-500">Takes 30 seconds. You can change everything later.</p>
        <p className="mt-1 text-xs text-ink-400">Signed in as {session?.user.email}</p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <Field label="Your name"><input className="input" required value={f.owner} onChange={set('owner')} placeholder="e.g. Rahul Sharma" /></Field>
          <Field label="Gym name"><input className="input" required value={f.name} onChange={set('name')} placeholder="e.g. Iron Paradise Fitness" /></Field>
          <Field label="Gym phone"><input className="input" required type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="City"><input className="input" required value={f.city} onChange={set('city')} placeholder="Pune" /></Field>
            <Field label="Area"><input className="input" value={f.address} onChange={set('address')} placeholder="FC Road" /></Field>
          </div>
          <div className="rounded-2xl bg-white/70 p-4 text-sm font-semibold text-ink-700">
            We'll add 4 starter plans (Monthly, Quarterly, Half-yearly, Yearly). Edit prices anytime in <b>Plans</b>.
          </div>
          <ErrorNote msg={err} />
          <Button type="submit" size="lg" className="w-full" loading={busy}>Start 14-day free trial</Button>
        </form>
      </div>
    </div>
  )
}
