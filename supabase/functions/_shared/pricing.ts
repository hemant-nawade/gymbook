// Keep in sync with src/lib/saas.ts
export const MONTHLY: Record<string, number> = { gold: 299, premium: 499, diamond: 799 }
export const OFF: Record<number, number> = { 1: 0, 3: 5, 6: 10, 12: 20 }
export const priceFor = (tier: string, months: number) => Math.round(MONTHLY[tier] * months * (1 - OFF[months] / 100))

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
