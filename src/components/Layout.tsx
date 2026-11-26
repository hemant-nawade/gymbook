import { useState, type CSSProperties } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, CalendarCheck, CreditCard, Crown, LayoutDashboard, LogOut, Menu, Receipt, Settings, UserPlus, Users, Wallet, X, PhoneCall,
} from 'lucide-react'
import { useGym } from '../context/GymContext'
import { Dumbbell } from './ui'

const nav = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/members', label: 'Members', icon: Users },
  { to: '/app/checkin', label: 'Check-in', icon: CalendarCheck },
  { to: '/app/payments', label: 'Payments', icon: Wallet },
  { to: '/app/enquiries', label: 'Enquiries', icon: PhoneCall },
  { to: '/app/expenses', label: 'Expenses', icon: Receipt },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
  { to: '/app/plans', label: 'Plans', icon: CreditCard },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]

export function Brand({ name, sub, light }: { name: string; sub?: string; light?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="icon-tile mirror-auto relative h-10 w-10 shrink-0 overflow-hidden bg-[linear-gradient(135deg,#FF7A3D,#E8407A_60%,#8B5CF6)]">
        <Dumbbell className="h-6 w-6 text-white" />
      </div>
      <div className="min-w-0">
        <p className={`truncate text-[15px] font-extrabold leading-tight ${light ? 'text-white' : 'text-ink-900'}`}>{name}</p>
        {sub && <p className={`truncate text-xs font-semibold ${light ? 'text-white/70' : 'text-ink-400'}`}>{sub}</p>}
      </div>
    </div>
  )
}

export default function Layout() {
  const { gym, signOut, isLive, daysLeft } = useGym()
  const navigate = useNavigate()
  const loc = useLocation()
  const [more, setMore] = useState(false)

  const banner =
    gym && !isLive ? { cls: 'bg-red-500/90 text-white', text: 'Your GymBook plan has expired. Renew to keep adding members.' }
    : gym?.plan === 'trial' ? { cls: 'bg-white/60 text-ink-800', text: `✨ Free trial · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left — all features unlocked` }
    : gym?.plan === 'active' && daysLeft <= 5 ? { cls: 'bg-amber-100/80 text-amber-900', text: `Plan renews in ${daysLeft} day${daysLeft === 1 ? '' : 's'}` }
    : null

  const mobileMain = [nav[0], nav[1], nav[2], nav[3]]
  const moreActive = !mobileMain.some((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))

  return (
    <div className="flex min-h-full">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 p-4 lg:block">
        <div className="glass flex h-full flex-col rounded-[28px] px-3 py-5">
          <div className="mb-6 px-2"><Brand name={gym?.name || 'GymBook'} sub={`Gym code · ${gym?.code}`} /></div>
          <nav className="no-scrollbar flex flex-1 flex-col gap-1 overflow-y-auto">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-bold transition duration-200 ${
                  isActive ? 'bg-ink-900 text-white shadow-[0_10px_22px_-12px_rgba(20,22,28,.7)]' : 'text-ink-600 hover:bg-white/70'}`}>
                {({ isActive }) => (<>
                  <Icon className={`h-5 w-5 transition group-hover:scale-110 ${isActive ? 'text-brand-300' : ''}`} /> {label}
                </>)}
              </NavLink>
            ))}
          </nav>
          <NavLink to="/app/subscription" className="glass-hero mirror mb-2 mt-3 block p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold"><Crown className="h-4 w-4 text-yellow-200" /> {gym?.plan === 'trial' ? 'Free trial' : `${gym?.tier?.toUpperCase()} plan`}</div>
            <p className="mt-0.5 text-xs font-semibold text-white/80">{isLive ? `${daysLeft} days left · Upgrade →` : 'Expired · Renew now →'}</p>
          </NavLink>
          <button onClick={async () => { await signOut(); navigate('/') }}
            className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-bold text-ink-500 hover:bg-white/70">
            <LogOut className="h-5 w-5" /> Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="safe-top sticky top-0 z-30 px-3 pt-2 lg:hidden">
          <div className="glass flex h-14 items-center justify-between rounded-[20px] px-3">
            <Brand name={gym?.name || 'GymBook'} sub={gym?.plan === 'trial' ? `Trial · ${daysLeft}d left` : `${gym?.tier} plan`} />
            <button onClick={() => navigate('/app/members/new')} className="icon-tile h-10 w-10 bg-[linear-gradient(135deg,#FF7A3D,#E8407A)]" aria-label="Add member">
              <UserPlus className="h-5 w-5" />
            </button>
          </div>
        </header>
        {banner && (
          <NavLink to="/app/subscription" className={`mx-3 mt-3 block rounded-2xl px-4 py-2 text-center text-[13px] font-bold backdrop-blur-xl lg:mx-8 lg:mt-5 ${banner.cls}`}>
            {banner.text}
          </NavLink>
        )}
        <main key={loc.pathname} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>

        {/* Floating bottom nav (mobile) */}
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden">
          <div className="glass-strong grid grid-cols-5 rounded-[26px] p-1.5">
            {mobileMain.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-bold transition duration-200 ${
                  isActive ? 'bg-ink-900 text-white shadow-[0_10px_20px_-10px_rgba(20,22,28,.7)]' : 'text-ink-500'}`}>
                <Icon className="h-[21px] w-[21px]" />{label}
              </NavLink>
            ))}
            <button onClick={() => setMore(true)} className={`flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-bold ${moreActive ? 'bg-ink-900 text-white' : 'text-ink-500'}`}>
              <Menu className="h-[21px] w-[21px]" />More
            </button>
          </div>
        </nav>

        {more && (
          <div className="fixed inset-0 z-50 flex items-end bg-ink-900/30 backdrop-blur-sm lg:hidden" onClick={() => setMore(false)}>
            <div className="glass-strong rise safe-bottom w-full rounded-t-[30px] p-5" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between">
                <p className="text-lg font-extrabold">More</p>
                <button onClick={() => setMore(false)} className="rounded-full bg-white/80 p-1.5"><X className="h-5 w-5" /></button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[...nav.slice(4), { to: '/app/subscription', label: 'Subscription', icon: Crown }].map(({ to, label, icon: Icon }, i) => (
                  <NavLink key={to} to={to} onClick={() => setMore(false)} style={{ '--i': i } as CSSProperties}
                    className="glass rise flex flex-col items-center gap-2 rounded-3xl px-2 py-4 text-sm font-bold text-ink-700">
                    <span className="icon-tile h-11 w-11 bg-[linear-gradient(135deg,#FF7A3D,#E8407A_60%,#8B5CF6)]"><Icon className="h-5 w-5" /></span>
                    {label}
                  </NavLink>
                ))}
                <button onClick={async () => { await signOut(); navigate('/') }} className="glass rise flex flex-col items-center gap-2 rounded-3xl px-2 py-4 text-sm font-bold text-ink-700" style={{ '--i': 6 } as CSSProperties}>
                  <span className="icon-tile h-11 w-11 bg-ink-800"><LogOut className="h-5 w-5" /></span>Log out
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
