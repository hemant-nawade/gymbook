import { createClient } from 'npm:@supabase/supabase-js@2'
import { cors, json, MONTHLY, OFF, priceFor } from '../_shared/pricing.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { gym_id, tier, months } = await req.json()
    if (!MONTHLY[tier] || OFF[months] === undefined) return json({ error: 'Invalid plan' }, 400)

    // who is calling?
    const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Not logged in' }, 401)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: staff } = await admin.from('gym_staff').select('role').eq('gym_id', gym_id).eq('user_id', user.id).maybeSingle()
    if (!staff || staff.role !== 'owner') return json({ error: 'Only the gym owner can buy a plan' }, 403)

    const amount = priceFor(tier, months) * 100
    const keyId = Deno.env.get('RAZORPAY_KEY_ID')!
    const secret = Deno.env.get('RAZORPAY_KEY_SECRET')!
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(`${keyId}:${secret}`) },
      body: JSON.stringify({ amount, currency: 'INR', receipt: `fd_${Date.now()}`, notes: { gym_id, tier, months: String(months) } }),
    })
    const order = await res.json()
    if (!res.ok) return json({ error: order?.error?.description || 'Razorpay error' }, 502)

    await admin.from('saas_payments').insert({ gym_id, tier, months, amount, razorpay_order_id: order.id })
    return json({ order_id: order.id, amount, key_id: keyId })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
