// FitDesk subscription tiers (what gyms pay you). Keep in sync with supabase/functions/_shared/pricing.ts
export type Tier = 'gold' | 'premium' | 'diamond'

export const TIERS: { id: Tier; name: string; monthly: number; members: string; features: string[]; color: string }[] = [
  {
    id: 'gold', name: 'Gold', monthly: 299, members: 'Up to 150 active members', color: 'from-amber-400 to-yellow-500',
    features: ['Member management', 'Custom membership plans', 'Payments & dues tracking', 'Attendance check-in', 'Member portal login'],
  },
  {
    id: 'premium', name: 'Premium', monthly: 499, members: 'Up to 500 active members', color: 'from-brand-400 to-brand-600',
    features: ['Everything in Gold', 'WhatsApp renewal reminders', 'Revenue reports', 'Member self check-in', 'Priority support'],
  },
  {
    id: 'diamond', name: 'Diamond', monthly: 799, members: 'Unlimited members', color: 'from-sky-400 to-indigo-500',
    features: ['Everything in Premium', 'Unlimited members', 'Multiple staff logins (soon)', 'Multi-branch (soon)', 'Dedicated onboarding'],
  },
]

export const DURATIONS = [
  { months: 1, off: 0, label: '1 month' },
  { months: 3, off: 5, label: '3 months' },
  { months: 6, off: 10, label: '6 months' },
  { months: 12, off: 20, label: '12 months' },
]

export const priceFor = (tier: Tier, months: number) => {
  const t = TIERS.find((x) => x.id === tier)!
  const d = DURATIONS.find((x) => x.months === months)!
  return Math.round(t.monthly * months * (1 - d.off / 100))
}
