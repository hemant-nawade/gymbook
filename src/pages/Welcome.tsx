import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, BarChart3, CalendarCheck, IdCard, MessageCircle, PhoneCall, QrCode, Users, Wallet } from 'lucide-react'
import { Dumbbell, Ring } from '../components/ui'

export default function Welcome() {
  return (
    <div className="safe-top safe-bottom min-h-full overflow-hidden">
      <div className="mx-auto max-w-6xl px-5 pb-12 pt-6 sm:pt-10">
        <nav className="rise flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="icon-tile mirror-auto relative h-11 w-11 overflow-hidden bg-[linear-gradient(135deg,#FF7A3D,#E8407A_60%,#8B5CF6)]"><Dumbbell className="h-6 w-6 text-white" /></div>
            <span className="text-2xl font-extrabold tracking-tight">GymBook</span>
          </div>
          <Link to="/login" className="glass rounded-2xl px-4 py-2 text-sm font-bold">Owner login</Link>
        </nav>

        <div className="mt-10 grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="glass rise inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-bold text-ink-700" style={{ '--i': 1 } as CSSProperties}>
              <BadgeCheck className="h-4 w-4 text-emerald-500" /> 14-day free trial · No card needed
            </span>
            <h1 className="rise mt-5 text-[40px] font-extrabold leading-[1.04] tracking-tight sm:text-[58px]" style={{ '--i': 2 } as CSSProperties}>
              Your gym. <br /><span className="gradient-text">Fully in control.</span>
            </h1>
            <p className="rise mt-5 max-w-lg text-[17px] leading-relaxed text-ink-600" style={{ '--i': 3 } as CSSProperties}>
              Members, fees, dues, attendance, enquiries, expenses and a member app with QR card — GymBook runs your gym from your phone and computer.
            </p>
            <div className="rise mt-8 flex flex-col gap-3 sm:flex-row" style={{ '--i': 4 } as CSSProperties}>
              <Link to="/login?mode=signup" className="relative inline-flex h-14 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#FF7A3D,#FF5B1F_45%,#E8407A)] px-7 text-[16px] font-extrabold text-white shadow-[0_18px_34px_-14px_rgba(232,64,122,.8)] mirror">
                Register your gym <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to="/portal" className="glass inline-flex h-14 items-center justify-center gap-2 rounded-2xl px-6 text-[16px] font-extrabold">
                <IdCard className="h-5 w-5 text-violet-500" /> I'm a member
              </Link>
            </div>
            <div className="rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-ink-500" style={{ '--i': 5 } as CSSProperties}>
              <span className="flex items-center gap-1.5"><MessageCircle className="h-4 w-4 text-emerald-500" /> WhatsApp reminders</span>
              <span className="flex items-center gap-1.5"><QrCode className="h-4 w-4 text-violet-500" /> QR member card</span>
              <span className="flex items-center gap-1.5"><BarChart3 className="h-4 w-4 text-brand-500" /> Profit reports</span>
            </div>
          </div>

          {/* floating glass preview */}
          <div className="relative mx-auto h-[440px] w-full max-w-[460px]" aria-hidden>
            <div className="glass-hero mirror-auto pop absolute left-0 right-6 top-6 p-5" style={{ animationDelay: '.2s' }}>
              <div className="flex items-center justify-between"><p className="text-sm font-bold text-white/80">Revenue this month</p><span className="chip bg-white/25 text-white">▲ 24%</span></div>
              <p className="mt-1 text-[38px] font-extrabold leading-none tracking-tight">₹1,48,500</p>
              <div className="mt-5 flex h-20 items-end gap-2">
                {[38, 52, 46, 64, 58, 76, 96].map((h, i) => <div key={i} className="bar-grow flex-1 rounded-t-lg bg-white/40" style={{ height: `${h}%`, '--i': i + 4, background: i === 6 ? '#fff' : undefined } as CSSProperties} />)}
              </div>
            </div>
            <div className="glass-strong rise absolute left-0 top-[230px] w-[220px] rounded-[24px] p-4 sm:-left-8 sm:w-[230px]" style={{ '--i': 6, animation: 'rise .6s .5s both, float2 9s ease-in-out infinite' } as CSSProperties}>
              <div className="flex items-center gap-3">
                <Ring value={18} max={30} size={64} stroke={8}><span className="text-lg font-extrabold">18</span></Ring>
                <div><p className="text-sm font-extrabold">Rahul Sharma</p><p className="text-xs font-semibold text-ink-500">Quarterly · 18 days left</p></div>
              </div>
            </div>
            <div className="glass-strong rise absolute right-0 top-[300px] w-[200px] sm:top-[268px] sm:w-[210px] rounded-[24px] p-4" style={{ '--i': 7, animation: 'rise .6s .7s both, float1 11s ease-in-out infinite' } as CSSProperties}>
              <div className="flex items-center gap-2.5">
                <div className="icon-tile h-10 w-10 bg-gradient-to-br from-emerald-400 to-green-600"><CalendarCheck className="h-5 w-5" /></div>
                <div><p className="text-sm font-extrabold">Checked in ✓</p><p className="text-xs font-semibold text-ink-500">IR0042 · 6:42 AM</p></div>
              </div>
            </div>
            <div className="glass rise absolute bottom-2 left-10 right-10 flex items-center justify-between rounded-[22px] px-4 py-3" style={{ '--i': 8 } as CSSProperties}>
              <span className="text-sm font-bold text-ink-700">🔥 86 check-ins today</span>
              <span className="chip bg-amber-100 text-amber-800">5 renewals due</span>
            </div>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { icon: Users, t: 'Members & plans', d: 'Auto member IDs, photos, custom plans', g: 'from-orange-400 to-pink-500' },
            { icon: Wallet, t: 'Fees & dues', d: 'Partial payments, receipts on WhatsApp', g: 'from-emerald-400 to-teal-600' },
            { icon: PhoneCall, t: 'Enquiries', d: 'Follow-ups that turn into members', g: 'from-fuchsia-400 to-violet-600' },
            { icon: BarChart3, t: 'Profit reports', d: 'Revenue, expenses, busy hours', g: 'from-sky-400 to-blue-600' },
          ].map(({ icon: Icon, t, d, g }, i) => (
            <div key={t} className="card card-hover mirror rise p-5" style={{ '--i': i + 6 } as CSSProperties}>
              <div className={`icon-tile mb-4 h-11 w-11 bg-gradient-to-br ${g}`}><Icon className="h-5 w-5" /></div>
              <p className="font-extrabold">{t}</p>
              <p className="mt-0.5 text-sm text-ink-500">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
