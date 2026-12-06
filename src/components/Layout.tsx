import { Link, Outlet } from 'react-router-dom'
import AccountMenu from './AccountMenu'

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
        <Link to="/" className="font-semibold">Photo Store 365</Link>
        <AccountMenu />
      </header>
      <main className="flex-1 p-4">
        <Outlet />
      </main>
    </div>
  )
}
