import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { GymProvider, useGym } from './context/GymContext'
import { isConfigured } from './lib/supabase'
import { Background, Spinner } from './components/ui'
import Layout from './components/Layout'
import Welcome from './pages/Welcome'
import AuthPage from './pages/AuthPage'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Members from './pages/Members'
import MemberForm from './pages/MemberForm'
import MemberDetail from './pages/MemberDetail'
import Plans from './pages/Plans'
import Payments from './pages/Payments'
import CheckIn from './pages/CheckIn'
import SettingsPage from './pages/Settings'
import Subscription from './pages/Subscription'
import PortalLogin from './portal/PortalLogin'
import PortalHome from './portal/PortalHome'
import SetupNeeded from './pages/SetupNeeded'
import Enquiries from './pages/Enquiries'
import Expenses from './pages/Expenses'
import Reports from './pages/Reports'

function RequireGym({ children }: { children: ReactNode }) {
  const { session, gym, loading } = useGym()
  if (loading) return <Spinner className="min-h-screen" label="Loading FitDesk…" />
  if (!session) return <Navigate to="/login" replace />
  if (!gym) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

function RequireSession({ children }: { children: ReactNode }) {
  const { session, gym, loading } = useGym()
  if (loading) return <Spinner className="min-h-screen" label="Loading FitDesk…" />
  if (!session) return <Navigate to="/login" replace />
  if (gym) return <Navigate to="/app" replace />
  return <>{children}</>
}

function Home() {
  const { session, gym, loading } = useGym()
  if (loading) return <Spinner className="min-h-screen" label="Loading FitDesk…" />
  if (session) return <Navigate to={gym ? '/app' : '/onboarding'} replace />
  return <Welcome />
}

export default function App() {
  if (!isConfigured) return <><Background /><SetupNeeded /></>
  return (
    <BrowserRouter>
      <Background />
      <GymProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/onboarding" element={<RequireSession><Onboarding /></RequireSession>} />
          <Route path="/portal" element={<PortalLogin />} />
          <Route path="/portal/home" element={<PortalHome />} />
          <Route path="/app" element={<RequireGym><Layout /></RequireGym>}>
            <Route index element={<Dashboard />} />
            <Route path="members" element={<Members />} />
            <Route path="members/new" element={<MemberForm />} />
            <Route path="members/:id" element={<MemberDetail />} />
            <Route path="members/:id/edit" element={<MemberForm />} />
            <Route path="plans" element={<Plans />} />
            <Route path="payments" element={<Payments />} />
            <Route path="checkin" element={<CheckIn />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="enquiries" element={<Enquiries />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="reports" element={<Reports />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </GymProvider>
    </BrowserRouter>
  )
}
