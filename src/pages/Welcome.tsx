import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, CalendarCheck, Dumbbell, IdCard, Users, Wallet } from 'lucide-react'

export default function Welcome() {
  return (
    <div className="safe-top safe-bottom min-h-full bg-white">
      <div className="relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-100 blur-3xl" />
        <div className="absolute -left-20 top-40 h-56 w-56 rounded-full bg-amber-100 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-5 pb-10 pt-8 sm:pt-14">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white"><Dumbbell className="h-5 w-5" /></div>
            <span className="text-xl font-extrabold tracking-tight">FitDesk</span>
          </div>

          <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="chip bg-brand-50 py-1 text-brand-700"><BadgeCheck className="h-3.5 w-3.5" /> 14-day free trial · No card needed</span>
              <h1 className="mt-4 text-[34px] font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
                Run your gym <span className="text-brand-500">without registers</span> and reminders on paper.
              </h1>
              <p className="mt-4 text-[16px] leading-relaxed text-ink-500">
                Members, memberships, fees, dues, attendance and a member app — all in one place, on your phone and computer.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link to="/login?mode=signup" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 font-bold text-white shadow-[0_8px_20px_-8px_rgba(255,91,31,.7)]">
                  Register your gym <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/login" className="inline-flex h-12 items-center justify-center rounded-xl border border-ink-200 bg-white px-6 font-bold text-ink-800">
                  Gym owner login
                </Link>
              </div>
              <Link to="/portal" className="mt-4 flex items-center justify-between rounded-2xl border border-ink-100 bg-ink-50 p-4 transition hover:border-brand-200">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-500 shadow-card"><IdCard className="h-5 w-5" /></div>
                  <div>
                    <p className="font-bold">I'm a gym member</p>
                    <p className="text-sm text-ink-500">Check membership, payments & attendance</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-ink-400" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: Users, t: 'Members', d: 'Auto member IDs, full profiles', c: 'bg-brand-50 text-brand-600' },
                { icon: Wallet, t: 'Fees & dues', d: 'Track paid, pending, receipts', c: 'bg-emerald-50 text-emerald-600' },
                { icon: CalendarCheck, t: 'Attendance', d: 'Check-in by ID or phone', c: 'bg-sky-50 text-sky-600' },
                { icon: BadgeCheck, t: 'Renewals', d: 'Expiring list + WhatsApp reminder', c: 'bg-amber-50 text-amber-600' },
              ].map(({ icon: Icon, t, d, c }) => (
                <div key={t} className="card p-4">
                  <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${c}`}><Icon className="h-5 w-5" /></div>
                  <p className="font-bold">{t}</p>
                  <p className="mt-0.5 text-sm text-ink-500">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
