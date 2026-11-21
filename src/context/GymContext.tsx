import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Gym } from '../lib/supabase'

type Ctx = {
  session: Session | null
  gym: Gym | null
  role: string | null
  loading: boolean
  refreshGym: () => Promise<void>
  signOut: () => Promise<void>
  isLive: boolean
  daysLeft: number
}

const GymCtx = createContext<Ctx>(null as unknown as Ctx)
export const useGym = () => useContext(GymCtx)

export function GymProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [gym, setGym] = useState<Gym | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const loadGym = useCallback(async (s: Session | null) => {
    if (!s) { setGym(null); setRole(null); return }
    const { data } = await supabase.from('gym_staff').select('role, gyms(*)').eq('user_id', s.user.id).limit(1).maybeSingle()
    const row = data as unknown as { role: string; gyms: Gym } | null
    setGym(row?.gyms ?? null)
    setRole(row?.role ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadGym(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        setLoading(true)
        loadGym(s).finally(() => setLoading(false))
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [loadGym])

  const refreshGym = useCallback(() => loadGym(session), [loadGym, session])
  const signOut = useCallback(async () => { await supabase.auth.signOut() }, [])

  const end = gym ? new Date(gym.plan === 'trial' ? gym.trial_ends_at : gym.plan_expires_at || 0).getTime() : 0
  const daysLeft = Math.max(0, Math.ceil((end - Date.now()) / 86400000))
  const isLive = !!gym && (gym.plan === 'trial' || gym.plan === 'active') && end > Date.now()

  return (
    <GymCtx.Provider value={{ session, gym, role, loading, refreshGym, signOut, isLive, daysLeft }}>
      {children}
    </GymCtx.Provider>
  )
}
