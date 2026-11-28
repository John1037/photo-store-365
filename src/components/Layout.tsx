import { Link, Outlet } from 'react-router-dom'
import { signOut, useAuth } from '../lib/auth'

export default function Layout() {
  const { session } = useAuth()
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
        <Link to="/" className="font-semibold">Photo Store 365</Link>
        <div className="flex items-center gap-3 text-sm text-neutral-400">
          <span className="hidden sm:inline">{session?.user.email}</span>
          <button onClick={() => signOut()} className="rounded-md border border-neutral-700 px-2 py-1 hover:bg-neutral-800">
            Sign out
          </button>
        </div>
      </header>
      <main className="flex-1 p-4">
        <Outlet />
      </main>
    </div>
  )
}
