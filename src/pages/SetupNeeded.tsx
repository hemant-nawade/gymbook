import { Dumbbell } from 'lucide-react'

export default function SetupNeeded() {
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="card max-w-md p-6">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500 text-white"><Dumbbell className="h-5 w-5" /></div>
        <h1 className="text-xl font-extrabold">Connect Supabase</h1>
        <p className="mt-2 text-sm text-ink-600">
          Create a <code className="rounded bg-ink-100 px-1">.env</code> file in the project folder with your Supabase URL and anon key,
          then restart <code className="rounded bg-ink-100 px-1">npm run dev</code>.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-ink-900 p-3 text-xs text-ink-100">{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}</pre>
      </div>
    </div>
  )
}
