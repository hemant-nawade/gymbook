import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, IdCard } from 'lucide-react'
import { errMsg, supabase } from '../lib/supabase'
import { Button, ErrorNote, Field } from '../components/ui'

export const PORTAL_KEY = 'fd_member_token'
export const getToken = () => { try { return localStorage.getItem(PORTAL_KEY) } catch { return null } }
export const setToken = (t: string | null) => { try { if (t) localStorage.setItem(PORTAL_KEY, t); else localStorage.removeItem(PORTAL_KEY) } catch { /* ignore */ } }

export default function PortalLogin() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const savedGym = (() => { try { return localStorage.getItem('fd_gym_code') || '' } catch { return '' } })()
  const [gymCode, setGymCode] = useState(params.get('gym') || savedGym)
  const [memberId, setMemberId] = useState('')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (getToken()) return <Navigate to="/portal/home" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    const { data, error } = await supabase.rpc('member_login', { p_gym_code: gymCode, p_member_code: memberId, p_pin: pin })
    setBusy(false)
    const res = data as { token?: string; error?: string } | null
    if (error || !res?.token) return setErr(error ? errMsg(error) : res?.error || 'Login failed')
    setToken(res.token)
    try { localStorage.setItem('fd_gym_code', gymCode.toUpperCase()) } catch { /* ignore */ }
    navigate('/portal/home', { replace: true })
  }

  return (
    <div className="safe-top flex min-h-full flex-col items-center justify-center px-4 py-6">
      <div className="glass-strong rise w-full max-w-md rounded-[30px] px-6 py-7">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <div className="mt-8 icon-tile mirror-auto relative h-12 w-12 overflow-hidden bg-[linear-gradient(135deg,#6D28D9,#8B5CF6_50%,#E8407A)]"><IdCard className="h-6 w-6" /></div>
        <h1 className="mt-5 text-[28px] font-extrabold tracking-tight">Member login</h1>
        <p className="mt-1 text-ink-500">See your membership, payments and attendance.</p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <Field label="Gym code" hint="Ask your gym's front desk">
            <input className="input uppercase tracking-wider" required value={gymCode} onChange={(e) => setGymCode(e.target.value.toUpperCase())} placeholder="e.g. IRO1234" />
          </Field>
          <Field label="Member ID">
            <input className="input uppercase tracking-wider" required value={memberId} onChange={(e) => setMemberId(e.target.value.toUpperCase())} placeholder="e.g. IR0001" />
          </Field>
          <Field label="PIN" hint="Usually the last 4 digits of your mobile number">
            <input className="input tracking-[.4em]" required type="password" inputMode="numeric" maxLength={6} value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••" />
          </Field>
          <ErrorNote msg={err} />
          <Button type="submit" size="lg" variant="dark" className="w-full" loading={busy}>Log in</Button>
        </form>
        <p className="mt-6 text-center text-sm text-ink-500">Gym owner? <Link to="/login" className="font-bold text-brand-600">Owner login →</Link></p>
      </div>
    </div>
  )
}
