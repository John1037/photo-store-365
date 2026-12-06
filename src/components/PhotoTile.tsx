import type { CoverPhoto } from '../lib/api'
import { LAYOUT_CLASSES, type SetLayout } from '../lib/display'
import { useThumbUrl } from '../lib/hooks'

export function PhotoTile({
  setId,
  photo,
  layout,
  dir,
  onOpen,
}: {
  setId: string
  photo: CoverPhoto
  layout: SetLayout
  dir?: FileSystemDirectoryHandle
  onOpen?: () => void
}) {
  const url = useThumbUrl(setId, photo, dir)
  const cls = LAYOUT_CLASSES[layout]
  const Tag = onOpen ? 'button' : 'div'
  return (
    <Tag
      onClick={onOpen}
      title={photo.relative_path}
      className={`flex items-center justify-center overflow-hidden rounded-md bg-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${cls.tile}`}
    >
      {url && <img src={url} alt={photo.relative_path} loading="lazy" className={cls.img} />}
    </Tag>
  )
}

export function PhotoGrid({ layout, children }: { layout: SetLayout; children: React.ReactNode }) {
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${LAYOUT_CLASSES[layout].minTile}px, 1fr))` }}
    >
      {children}
    </div>
  )
}
