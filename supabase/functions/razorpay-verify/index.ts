import { createClient } from 'npm:@supabase/supabase-js@2'
import { cors, json } from '../_shared/pricing.ts'

async function hmacHex(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json()
    const expected = await hmacHex(Deno.env.get('RAZORPAY_KEY_SECRET')!, `${razorpay_order_id}|${razorpay_payment_id}`)
    if (expected !== razorpay_signature) return json({ error: 'Invalid signature' }, 400)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: sp } = await admin.from('saas_payments').select('*').eq('razorpay_order_id', razorpay_order_id).single()
    if (!sp) return json({ error: 'Order not found' }, 404)
    if (sp.status === 'paid') return json({ ok: true, already: true })

    const { data: gym } = await admin.from('gyms').select('plan, tier, plan_expires_at').eq('id', sp.gym_id).single()
    // Extend from current expiry if same tier and still active, otherwise from now
    const now = new Date()
    const cur = gym?.plan === 'active' && gym.tier === sp.tier && gym.plan_expires_at && new Date(gym.plan_expires_at) > now
      ? new Date(gym.plan_expires_at) : now
    cur.setMonth(cur.getMonth() + sp.months)

    await admin.from('saas_payments').update({ status: 'paid', razorpay_payment_id }).eq('id', sp.id)
    await admin.from('gyms').update({ plan: 'active', tier: sp.tier, plan_expires_at: cur.toISOString() }).eq('id', sp.gym_id)
    return json({ ok: true, plan_expires_at: cur.toISOString() })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
