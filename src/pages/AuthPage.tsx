import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Dumbbell } from 'lucide-react'
import { errMsg, supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { Button, ErrorNote, Field } from '../components/ui'

export default function AuthPage() {
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(params.get('mode') === 'signup' ? 'signup' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const { session, gym } = useGym()

  if (session) return <Navigate to={gym ? '/app' : '/onboarding'} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null); setInfo(null); setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (!data.session) setInfo('Account created! Check your email and click the confirmation link, then log in.')
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/login' })
        if (error) throw error
        setInfo('Password reset link sent to your email.')
      }
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="safe-top flex min-h-full flex-col items-center justify-center px-4 py-6">
      <div className="glass-strong rise w-full max-w-md rounded-[30px] px-6 py-7">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-500"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <div className="mt-8 icon-tile mirror-auto relative h-12 w-12 overflow-hidden bg-[linear-gradient(135deg,#FF7A3D,#E8407A_60%,#8B5CF6)]"><Dumbbell className="h-6 w-6" /></div>
        <h1 className="mt-5 text-[28px] font-extrabold tracking-tight">
          {mode === 'signup' ? 'Register your gym' : mode === 'login' ? 'Welcome back' : 'Reset password'}
        </h1>
        <p className="mt-1 text-ink-500">
          {mode === 'signup' ? 'Create your owner account — 14 days free.' : mode === 'login' ? 'Log in to manage your gym.' : "We'll email you a reset link."}
        </p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <Field label="Email">
            <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@yourgym.com" />
          </Field>
          {mode !== 'reset' && (
            <Field label="Password">
              <input className="input" type="password" required minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
            </Field>
          )}
          <ErrorNote msg={err} />
          {info && <div className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700">{info}</div>}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {mode === 'signup' ? 'Create account' : mode === 'login' ? 'Log in' : 'Send reset link'}
          </Button>
        </form>

        <div className="mt-6 space-y-2 text-center text-sm text-ink-500">
          {mode === 'login' && (
            <>
              <button className="font-semibold text-ink-600" onClick={() => setMode('reset')}>Forgot password?</button>
              <p>New gym? <button className="font-bold text-brand-600" onClick={() => setMode('signup')}>Register free</button></p>
            </>
          )}
          {mode !== 'login' && (
            <p>Already registered? <button className="font-bold text-brand-600" onClick={() => setMode('login')}>Log in</button></p>
          )}
          <p className="pt-3">Gym member? <Link to="/portal" className="font-bold text-ink-800">Member login →</Link></p>
        </div>
      </div>
    </div>
  )
}
