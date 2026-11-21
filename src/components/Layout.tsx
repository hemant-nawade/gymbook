import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { CalendarCheck, CreditCard, Crown, Dumbbell, LayoutDashboard, LogOut, Settings, Users, Wallet } from 'lucide-react'
import { useGym } from '../context/GymContext'

const nav = [
  { to: '/app', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/app/members', label: 'Members', icon: Users },
  { to: '/app/checkin', label: 'Check-in', icon: CalendarCheck },
  { to: '/app/payments', label: 'Payments', icon: Wallet },
  { to: '/app/plans', label: 'Plans', icon: CreditCard },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]
const mobileNav = [nav[0], nav[1], nav[2], nav[3], nav[5]]

export default function Layout() {
  const { gym, signOut, isLive, daysLeft } = useGym()
  const navigate = useNavigate()

  const banner =
    gym && !isLive ? { cls: 'bg-red-600 text-white', text: 'Your FitDesk plan has expired. Renew to keep adding members.' }
    : gym?.plan === 'trial' && daysLeft <= 14 ? { cls: 'bg-brand-50 text-brand-800', text: `Free trial: ${daysLeft} day${daysLeft === 1 ? '' : 's'} left` }
    : gym?.plan === 'active' && daysLeft <= 5 ? { cls: 'bg-amber-50 text-amber-800', text: `Plan renews in ${daysLeft} day${daysLeft === 1 ? '' : 's'}` }
    : null

  return (
    <div className="flex min-h-full">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-ink-100 bg-white px-4 py-5 lg:flex">
        <div className="mb-7 flex items-center gap-2.5 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white"><Dumbbell className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold leading-tight">{gym?.name}</p>
            <p className="text-xs font-medium text-ink-400">Gym code · {gym?.code}</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition ${
                isActive ? 'bg-brand-50 text-brand-600' : 'text-ink-600 hover:bg-ink-50'}`}>
              <Icon className="h-5 w-5" /> {label}
            </NavLink>
          ))}
          <NavLink to="/app/subscription"
            className={({ isActive }) => `mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition ${
              isActive ? 'bg-amber-50 text-amber-700' : 'text-ink-600 hover:bg-ink-50'}`}>
            <Crown className="h-5 w-5 text-amber-500" /> Subscription
          </NavLink>
        </nav>
        <button onClick={async () => { await signOut(); navigate('/') }}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold text-ink-500 hover:bg-ink-50">
          <LogOut className="h-5 w-5" /> Log out
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="safe-top sticky top-0 z-30 border-b border-ink-100 bg-white/90 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white"><Dumbbell className="h-[18px] w-[18px]" /></div>
              <p className="truncate text-[15px] font-extrabold">{gym?.name}</p>
            </div>
            <NavLink to="/app/subscription" className="chip bg-amber-50 py-1 text-amber-700">
              <Crown className="h-3.5 w-3.5" /> {gym?.plan === 'trial' ? 'Trial' : gym?.tier}
            </NavLink>
          </div>
        </header>
        {banner && (
          <NavLink to="/app/subscription" className={`block px-4 py-2 text-center text-sm font-semibold ${banner.cls}`}>
            {banner.text} →
          </NavLink>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>

        {/* Bottom nav (mobile) */}
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white lg:hidden">
          <div className="grid grid-cols-5">
            {mobileNav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${
                  isActive ? 'text-brand-600' : 'text-ink-400'}`}>
                {({ isActive }) => (
                  <>
                    <span className={`flex h-8 w-12 items-center justify-center rounded-full transition ${isActive ? 'bg-brand-50' : ''}`}>
                      <Icon className="h-[21px] w-[21px]" />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}
