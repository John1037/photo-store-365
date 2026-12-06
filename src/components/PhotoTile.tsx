import type { ReactNode } from 'react'
import type { CoverPhoto } from '../lib/api'
import { LAYOUT_CLASSES, type SetLayout } from '../lib/display'
import { useThumbUrl } from '../lib/hooks'

export function PhotoTile({
  setId,
  photo,
  layout,
  dir,
  onOpen,
  selecting = false,
  isHero = false,
}: {
  setId: string
  photo: CoverPhoto
  layout: SetLayout
  dir?: FileSystemDirectoryHandle
  onOpen?: () => void
  selecting?: boolean
  isHero?: boolean
}) {
  const url = useThumbUrl(setId, photo, dir)
  const cls = LAYOUT_CLASSES[layout]
  const Tag = onOpen ? 'button' : 'div'
  return (
    <Tag
      onClick={onOpen}
      title={photo.relative_path}
      className={`relative flex items-center justify-center overflow-hidden rounded-md bg-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${cls.tile} ${
        selecting ? 'cursor-crosshair ring-1 ring-amber-500/40 hover:ring-2 hover:ring-amber-400' : ''
      }`}
    >
      {url && <img src={url} alt={photo.relative_path} loading="lazy" className={cls.img} />}
      {isHero && (
        <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 py-0.5 text-xs text-amber-300" title="Hero image">
          ★
        </span>
      )}
    </Tag>
  )
}

export function PhotoGrid({ layout, children }: { layout: SetLayout; children: ReactNode }) {
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${LAYOUT_CLASSES[layout].minTile}px, 1fr))` }}
    >
      {children}
    </div>
  )
}
