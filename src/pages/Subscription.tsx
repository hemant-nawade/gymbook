import { useState } from 'react'
import { Check, Crown, ShieldCheck } from 'lucide-react'
import { errMsg, supabase } from '../lib/supabase'
import { useGym } from '../context/GymContext'
import { DURATIONS, priceFor, TIERS, type Tier } from '../lib/saas'
import { fmtDate, inr } from '../lib/format'
import { Button, ErrorNote, PageHeader, toast } from '../components/ui'

declare global {
  interface Window { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void } }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true)
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
}

export default function Subscription() {
  const { gym, refreshGym, isLive, daysLeft, session } = useGym()
  const [months, setMonths] = useState(1)
  const [busy, setBusy] = useState<Tier | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function buy(tier: Tier) {
    if (!gym) return
    setBusy(tier); setErr(null)
    try {
      const ok = await loadRazorpay()
      if (!ok) throw new Error('Could not load Razorpay. Check your internet.')
      const { data, error } = await supabase.functions.invoke('razorpay-order', { body: { gym_id: gym.id, tier, months } })
      if (error) throw error
      const order = data as { order_id: string; amount: number; key_id: string }
      const rz = new window.Razorpay!({
        key: order.key_id, order_id: order.order_id, amount: order.amount, currency: 'INR',
        name: 'FitDesk', description: `${TIERS.find((t) => t.id === tier)!.name} plan · ${months} month${months > 1 ? 's' : ''}`,
        prefill: { email: session?.user.email, contact: gym.phone || '' },
        theme: { color: '#FF5B1F' },
        handler: async (resp: Record<string, string>) => {
          const { error: e2 } = await supabase.functions.invoke('razorpay-verify', { body: resp })
          if (e2) { setErr('Payment received but verification failed. Contact support with your payment ID: ' + resp.razorpay_payment_id); return }
          await refreshGym()
          toast('Plan activated 🎉')
        },
        modal: { ondismiss: () => setBusy(null) },
      })
      rz.on('payment.failed', () => setErr('Payment failed. Please try again.'))
      rz.open()
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="rise">
      <PageHeader title="Subscription" subtitle="Your FitDesk plan" icon={<Crown className="h-6 w-6" />} />

      <div className={`mb-5 rounded-[26px] p-5 ${isLive ? 'glass-hero mirror-auto' : 'bg-red-600 text-white'}`}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15"><Crown className="h-5 w-5 text-amber-300" /></div>
          <div>
            <p className="text-sm text-white/70">Current plan</p>
            <p className="text-xl font-extrabold capitalize">{gym?.plan === 'trial' ? 'Free trial (all features)' : `${gym?.tier} plan`}</p>
          </div>
        </div>
        <p className="mt-3 text-sm text-white/80">
          {isLive
            ? `${gym?.plan === 'trial' ? 'Trial ends' : 'Valid till'} ${fmtDate(gym?.plan === 'trial' ? gym.trial_ends_at : gym?.plan_expires_at)} · ${daysLeft} days left`
            : 'Expired — renew to add members and memberships. Your data is safe.'}
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {DURATIONS.map((d) => (
          <button key={d.months} onClick={() => setMonths(d.months)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${months === d.months ? 'bg-ink-900 text-white' : 'border border-ink-200 bg-white text-ink-600'}`}>
            {d.label}{d.off > 0 && <span className={`ml-1.5 ${months === d.months ? 'text-emerald-300' : 'text-emerald-600'}`}>-{d.off}%</span>}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {TIERS.map((t) => {
          const current = gym?.plan === 'active' && gym.tier === t.id
          const price = priceFor(t.id, months)
          return (
            <div key={t.id} className={`card relative flex flex-col overflow-hidden p-5 ${t.id === 'premium' ? 'ring-2 ring-brand-500' : ''}`}>
              {t.id === 'premium' && <span className="absolute right-4 top-4 chip bg-brand-500 text-white">Popular</span>}
              <div className={`mb-3 h-1.5 w-12 rounded-full bg-gradient-to-r ${t.color}`} />
              <p className="text-lg font-extrabold">{t.name}</p>
              <p className="text-sm text-ink-500">{t.members}</p>
              <p className="mt-3"><span className="text-3xl font-extrabold">{inr(price)}</span>
                <span className="text-sm text-ink-500"> / {months === 1 ? 'month' : `${months} months`}</span></p>
              {months > 1 && <p className="text-xs font-semibold text-emerald-600">= {inr(Math.round(price / months))}/month</p>}
              <ul className="mt-4 flex-1 space-y-2">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-ink-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{f}</li>
                ))}
              </ul>
              <Button className="mt-5 w-full" variant={t.id === 'premium' ? 'primary' : 'dark'} loading={busy === t.id} onClick={() => buy(t.id)}>
                {current ? 'Extend plan' : `Choose ${t.name}`}
              </Button>
            </div>
          )
        })}
      </div>
      <div className="mt-4"><ErrorNote msg={err} /></div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-400"><ShieldCheck className="h-4 w-4" /> Secure payment by Razorpay · UPI, cards, netbanking</p>
    </div>
  )
}
