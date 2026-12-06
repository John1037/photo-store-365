import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useThumbUrl } from '../lib/hooks'
import type { CoverRef } from '../lib/covers'
import { CARD_MIN_WIDTH, DEFAULT_SET_LAYOUT, LAYOUT_ASPECT, LAYOUT_CLASSES, cropStyle, resolveCrop, type SetLayout } from '../lib/display'

export function CoverImage({ cover, layout = DEFAULT_SET_LAYOUT }: { cover: CoverRef; layout?: SetLayout }) {
  const url = useThumbUrl(cover?.setId ?? '', cover?.photo ?? null)
  const cls = LAYOUT_CLASSES[layout]
  const crop = cover ? resolveCrop(cover.crops, layout) : undefined
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-neutral-800 ${cls.tile}`}>
      {url && crop ? (
        <img src={url} alt="" className="absolute" style={cropStyle(crop, LAYOUT_ASPECT[layout])} />
      ) : url ? (
        <img src={url} alt="" className={cls.img} />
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

export function Card({
  to,
  title,
  cover,
  meta,
  layout,
  starred = false,
}: {
  to?: string
  title: string
  cover: CoverRef
  meta: ReactNode
  layout?: SetLayout
  starred?: boolean
}) {
  const body = (
    <>
      <CoverImage cover={cover} layout={layout} />
      <div className="p-3">
        <h3 className="truncate font-medium group-hover:text-sky-400">
          {starred && <span className="mr-1 text-amber-300" title="Supplies the hero image">★</span>}
          {title}
        </h3>
        <div className="mt-0.5 text-xs text-neutral-400">{meta}</div>
      </div>
    </>
  )
  const cls = 'group overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900 transition hover:border-neutral-600'
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

export function CardGrid({ layout = DEFAULT_SET_LAYOUT, children }: { layout?: SetLayout; children: ReactNode }) {
  return (
    <div
      className="grid items-start gap-4"
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_WIDTH[layout]}px, 1fr))` }}
    >
      {children}
    </div>
  )
}
