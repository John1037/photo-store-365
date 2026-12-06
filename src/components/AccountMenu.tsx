import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { signOut, useAuth } from '../lib/auth'

export default function AccountMenu() {
  const { session } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const item = 'block w-full px-3 py-2 text-left text-sm hover:bg-neutral-800'

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1 rounded-md border border-neutral-700 px-2.5 py-1 text-sm text-neutral-300 hover:bg-neutral-800"
      >
        Account
        <svg viewBox="0 0 20 20" className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} fill="currentColor">
          <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
        </svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-1 w-64 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900 shadow-xl">
          <div className="truncate border-b border-neutral-800 px-3 py-2 text-sm text-neutral-400" title={session?.user.email}>
            {session?.user.email}
          </div>
          <Link role="menuitem" to="/account" className={item} onClick={() => setOpen(false)}>
            Account Settings
          </Link>
          <button role="menuitem" className={`${item} text-red-300`} onClick={() => signOut()}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
