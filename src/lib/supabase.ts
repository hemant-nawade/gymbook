import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT'))

export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL as string | undefined) || window.location.origin

/** Turn Postgres / Supabase errors into a readable message */
export function errMsg(e: unknown): string {
  const raw = (e as { message?: string })?.message || String(e)
  return raw.replace(/^(SUBSCRIPTION_EXPIRED|LIMIT_REACHED):\s*/, '')
}

export type Gym = {
  id: string; owner_id: string; name: string; code: string; phone: string | null; email: string | null
  address: string | null; city: string | null; gst_number: string | null; logo_url: string | null
  member_prefix: string; open_time: string | null; close_time: string | null
  plan: 'trial' | 'active' | 'expired' | 'cancelled'; tier: 'gold' | 'premium' | 'diamond'
  trial_ends_at: string; plan_expires_at: string | null; created_at: string
}

export type Plan = {
  id: string; gym_id: string; name: string; duration_value: number; duration_unit: 'day' | 'month'
  price: number; admission_fee: number; description: string | null; is_active: boolean
}

export type MemberStatus = 'active' | 'expiring' | 'expired' | 'no_plan' | 'inactive'

export type Member = {
  id: string; gym_id: string; member_code: string; name: string; phone: string | null; email: string | null
  gender: 'male' | 'female' | 'other' | null; dob: string | null; address: string | null
  emergency_contact: string | null; blood_group: string | null; height_cm: number | null; weight_kg: number | null
  goal: string | null; photo_url: string | null; notes: string | null; joined_on: string; is_active: boolean
  created_at: string
}

export type MemberOverview = Member & {
  membership_id: string | null; plan_name: string | null; start_date: string | null; end_date: string | null
  total: number | null; amount_paid: number | null; due: number; total_due: number
  status: MemberStatus; days_left: number | null
}

export type Membership = {
  id: string; member_id: string; plan_id: string | null; plan_name: string; start_date: string; end_date: string
  price: number; admission_fee: number; discount: number; total: number; amount_paid: number; created_at: string
}

export type Payment = {
  id: string; gym_id: string; member_id: string; membership_id: string | null; amount: number
  mode: 'cash' | 'upi' | 'card' | 'bank'; note: string | null; paid_on: string
}
