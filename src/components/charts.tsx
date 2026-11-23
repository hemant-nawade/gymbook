import { useId, useState, type CSSProperties } from 'react'

/** Animated vertical bars. Optional second series drawn as a thin bar beside. */
export function BarChart({ data, height = 180, format = (n: number) => String(n), highlightLast = true, second, secondLabel, firstLabel }: {
  data: { label: string; value: number; second?: number }[]; height?: number; format?: (n: number) => string
  highlightLast?: boolean; second?: boolean; secondLabel?: string; firstLabel?: string
}) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, second ? d.second || 0 : 0)))
  const [hover, setHover] = useState<number | null>(null)
  return (
    <div>
      {second && (
        <div className="mb-2 flex gap-4 text-xs font-bold text-ink-500">
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[linear-gradient(135deg,#FF7A3D,#E8407A)]" />{firstLabel}</span>
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-violet-300" />{secondLabel}</span>
        </div>
      )}
      <div className="flex items-end gap-2" style={{ height }}>
        {data.map((d, i) => {
          const last = highlightLast && i === data.length - 1
          return (
            <div key={d.label + i} className="relative flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)}>
              {hover === i && (
                <div className="pop absolute -top-1 z-10 whitespace-nowrap rounded-lg bg-ink-900 px-2 py-1 text-[11px] font-bold text-white shadow-lg">
                  {format(d.value)}{second && d.second !== undefined ? ` · ${format(d.second)}` : ''}
                </div>
              )}
              <div className="flex h-full w-full items-end justify-center gap-1">
                <div className={`bar-grow w-full max-w-[34px] rounded-t-xl rounded-b-md ${last || hover === i ? 'bg-[linear-gradient(180deg,#FF7A3D,#E8407A)] shadow-[0_10px_20px_-10px_rgba(232,64,122,.8)]' : 'bg-[linear-gradient(180deg,rgba(255,122,61,.55),rgba(232,64,122,.35))]'}`}
                  style={{ height: `${Math.max(3, (d.value / max) * 100)}%`, '--i': i } as CSSProperties} />
                {second && (
                  <div className="bar-grow w-full max-w-[14px] rounded-t-lg rounded-b-md bg-violet-300/80"
                    style={{ height: `${Math.max(3, ((d.second || 0) / max) * 100)}%`, '--i': i } as CSSProperties} />
                )}
              </div>
              <span className={`text-[11px] font-bold ${last ? 'text-ink-800' : 'text-ink-400'}`}>{d.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Smooth area line with gradient fill, draws itself in. */
export function AreaChart({ data, height = 150, format = (n: number) => String(n), color = '#E8407A', light }: {
  data: { label: string; value: number }[]; height?: number; format?: (n: number) => string; color?: string; light?: boolean
}) {
  const id = useId().replace(/:/g, '')
  const W = 600, H = height, pad = 18
  if (data.length === 0) return null
  const min = Math.min(...data.map((d) => d.value)), max = Math.max(...data.map((d) => d.value))
  const span = max - min || 1
  const pts = data.map((d, i) => [pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1), H - pad - ((d.value - min) / span) * (H - pad * 2.4)])
  const path = pts.map((p, i) => {
    if (i === 0) return `M${p[0]},${p[1]}`
    const prev = pts[i - 1]; const cx = (prev[0] + p[0]) / 2
    return `C${cx},${prev[1]} ${cx},${p[1]} ${p[0]},${p[1]}`
  }).join(' ')
  const area = `${path} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full overflow-visible">
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".35" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={light ? '#fff' : '#FF7A3D'} /><stop offset="100%" stopColor={light ? '#fff' : '#8B5CF6'} /></linearGradient>
      </defs>
      <path d={area} fill={`url(#a${id})`} className="rise" />
      <path d={path} fill="none" stroke={`url(#l${id})`} strokeWidth="3.5" strokeLinecap="round" style={{ strokeDasharray: 1600, strokeDashoffset: 1600, animation: 'draw 1.4s ease-out forwards' }} />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r="5" fill="#fff" stroke={color} strokeWidth="2.5" className="pop" style={{ animationDelay: `${0.6 + i * 0.05}s` }} />
          <text x={p[0]} y={H + 14} textAnchor="middle" className={`text-[11px] font-bold ${light ? 'fill-white/80' : 'fill-ink-400'}`}>{data[i].label}</text>
          {i === pts.length - 1 && <text x={p[0]} y={p[1] - 12} textAnchor="end" className={`text-[12px] font-extrabold ${light ? 'fill-white' : 'fill-ink-800'}`}>{format(data[i].value)}</text>}
        </g>
      ))}
    </svg>
  )
}

const DONUT = ['#FF5B1F', '#E8407A', '#8B5CF6', '#38BDF8', '#22C55E', '#FFB020', '#94A3B8']

/** Donut with legend */
export function Donut({ data, format = (n: number) => String(n), size = 150 }: {
  data: { label: string; value: number }[]; format?: (n: number) => string; size?: number
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const r = 54, c = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 140 140" className="-rotate-90 shrink-0">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="20" />
        {total > 0 && data.map((d, i) => {
          const len = (d.value / total) * c
          const el = <circle key={d.label} cx="70" cy="70" r={r} fill="none" stroke={DONUT[i % DONUT.length]} strokeWidth="20"
            strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-acc} className="rise" style={{ '--i': i } as CSSProperties} />
          acc += len
          return el
        })}
      </svg>
      <div className="min-w-[140px] flex-1 space-y-2">
        {data.map((d, i) => (
          <div key={d.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-semibold capitalize text-ink-700"><i className="h-2.5 w-2.5 rounded-full" style={{ background: DONUT[i % DONUT.length] }} />{d.label}</span>
            <span className="font-extrabold">{format(d.value)} <span className="text-xs font-bold text-ink-400">{total ? Math.round((d.value / total) * 100) : 0}%</span></span>
          </div>
        ))}
        {data.length === 0 && <p className="text-sm text-ink-400">No data yet</p>}
      </div>
    </div>
  )
}
