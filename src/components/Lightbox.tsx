import { useCallback, useEffect, useRef, useState } from 'react'
import type { Photo } from '../lib/api'
import { getPhotoFile } from '../lib/folders'

const INTERVALS = [3, 5, 8, 15]

export default function Lightbox({
  photos,
  dir,
  startIndex,
  startPlaying,
  coverId,
  onSetCover,
  onClose,
}: {
  photos: Photo[]
  dir: FileSystemDirectoryHandle
  startIndex: number
  startPlaying: boolean
  coverId: string | null
  onSetCover: (photo: Photo) => void
  onClose: () => void
}) {
  const [index, setIndex] = useState(startIndex)
  const [playing, setPlaying] = useState(startPlaying)
  const [seconds, setSeconds] = useState(5)
  const [url, setUrl] = useState<string>()
  const [error, setError] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const photo = photos[index]

  const next = useCallback(() => setIndex((i) => (i + 1) % photos.length), [photos.length])
  const prev = useCallback(() => setIndex((i) => (i - 1 + photos.length) % photos.length), [photos.length])

  // Load the full-resolution file for the current photo.
  useEffect(() => {
    let cancelled = false
    let objectUrl: string | undefined
    getPhotoFile(dir, photo.relative_path)
      .then((file) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(file)
        setUrl(objectUrl)
        setError('')
      })
      .catch(() => !cancelled && setError(`Can’t open ${photo.relative_path}`))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [dir, photo.relative_path])

  // Slideshow timer: restarts on every slide change.
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(next, seconds * 1000)
    return () => clearTimeout(t)
  }, [playing, seconds, index, next])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key === 'Escape' && !document.fullscreenElement) onClose()
      else if (e.key === 'f') toggleFullscreen()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, onClose])

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else rootRef.current?.requestFullscreen()
  }

  const btn = 'rounded-md px-2.5 py-1 text-sm hover:bg-white/10'

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm text-neutral-300">
        <span className="min-w-0 flex-1 truncate">
          {photo.relative_path} <span className="text-neutral-500">· {index + 1} / {photos.length}</span>
        </span>
        <button className={btn} onClick={() => setPlaying((p) => !p)}>{playing ? '❚❚ Pause' : '▶ Slideshow'}</button>
        <select
          value={seconds}
          onChange={(e) => setSeconds(Number(e.target.value))}
          className="rounded-md bg-neutral-900 px-1.5 py-1 text-sm"
          title="Seconds per photo"
        >
          {INTERVALS.map((s) => <option key={s} value={s}>{s}s</option>)}
        </select>
        <button className={btn} onClick={() => onSetCover(photo)} disabled={coverId === photo.id}>
          {coverId === photo.id ? '★ Cover' : '☆ Set as cover'}
        </button>
        <button className={btn} onClick={toggleFullscreen}>⛶ Fullscreen</button>
        <button className={btn} onClick={onClose}>✕ Close</button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {error ? (
          <p className="text-red-400">{error}</p>
        ) : (
          url && <img src={url} alt={photo.relative_path} className="max-h-full max-w-full object-contain" />
        )}
        <button onClick={prev} className="absolute inset-y-0 left-0 w-1/5 text-4xl text-white/0 hover:text-white/60" aria-label="Previous">‹</button>
        <button onClick={next} className="absolute inset-y-0 right-0 w-1/5 text-4xl text-white/0 hover:text-white/60" aria-label="Next">›</button>
      </div>
    </div>
  )
}
