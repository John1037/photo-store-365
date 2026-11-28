import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useThumbUrl } from '../lib/hooks'
import type { CoverRef } from '../lib/covers'

export function CoverImage({ cover, className = '' }: { cover: CoverRef; className?: string }) {
  const url = useThumbUrl(cover?.setId ?? '', cover?.photo ?? null)
  return (
    <div className={`flex items-center justify-center overflow-hidden bg-neutral-800 ${className}`}>
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-10 w-10 text-neutral-600" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="10" r="1.5" />
          <path d="m21 16-5-5-8 8" />
        </svg>
      )}
    </div>
  )
}

export function Card({ to, title, cover, meta }: { to: string; title: string; cover: CoverRef; meta: ReactNode }) {
  return (
    <Link
      to={to}
      className="group overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900 transition hover:border-neutral-600"
    >
      <CoverImage cover={cover} className="aspect-[4/3]" />
      <div className="p-3">
        <h3 className="truncate font-medium group-hover:text-sky-400">{title}</h3>
        <div className="mt-0.5 text-xs text-neutral-400">{meta}</div>
      </div>
    </Link>
  )
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">{children}</div>
}
