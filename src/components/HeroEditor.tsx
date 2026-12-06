import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Photo } from '../lib/api'
import { getPhotoFile } from '../lib/folders'
import {
  LAYOUT_ASPECT,
  SET_LAYOUTS,
  containW,
  coverW,
  defaultCrop,
  resolveCrop,
  type HeroCrop,
  type HeroCrops,
  type SetLayout,
} from '../lib/display'
import { Button, ErrorText } from './ui'

const TAB_LABEL: Record<SetLayout, string> = {
  'square-crop': 'Square (fill)',
  'square-fit': 'Square (fit)',
  'landscape-width': 'Landscape 4:3',
  'portrait-height': 'Portrait 3:4',
}

const MAX_ZOOM_IN = 8 // relative to "exactly covers the frame"
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export default function HeroEditor({
  photo,
  dir,
  initialCrops,
  initialLayout,
  usage = [],
  onSave,
  onClose,
}: {
  photo: Photo
  dir: FileSystemDirectoryHandle
  initialCrops: HeroCrops
  initialLayout: SetLayout
  /** Where this hero appears and in which card shape, shown as a framing hint. */
  usage?: { where: string; layout: SetLayout }[]
  onSave: (crops: HeroCrops) => Promise<void>
  onClose: () => void
}) {
  const [url, setUrl] = useState<string>()
  const [ar, setAr] = useState<number>()
  const [layout, setLayout] = useState<SetLayout>(initialLayout)
  const [crops, setCrops] = useState<HeroCrops>(initialCrops)
  const [lockToImage, setLockToImage] = useState(false)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const stageRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; crop: HeroCrop } | null>(null)

  // Full-resolution original for accurate framing.
  useEffect(() => {
    let objectUrl: string | undefined
    let cancelled = false
    getPhotoFile(dir, photo.relative_path)
      .then((f) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(f)
        setUrl(objectUrl)
      })
      .catch(() => setError(`Can’t open ${photo.relative_path}`))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [dir, photo.relative_path])

  // Track stage size.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setStage({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const a = LAYOUT_ASPECT[layout]
  // Same resolution as the cards: own framing, else derived from another shape's, else automatic.
  const cropFor = (l: SetLayout): HeroCrop | undefined => {
    if (!ar) return undefined
    const resolved = resolveCrop(crops, l)
    return resolved ? { ...resolved, ar } : defaultCrop(l, ar)
  }
  const crop = cropFor(layout)
  const limits = (l: SetLayout, locked: boolean) => {
    const la = LAYOUT_ASPECT[l]
    const r = ar ?? 1
    // Fully zoomed out: whole image visible, or (when locked) image just covers the frame.
    return { wMin: coverW(la, r) / MAX_ZOOM_IN, wMax: locked ? coverW(la, r) : containW(la, r) }
  }
  const { wMin, wMax } = limits(layout, lockToImage)

  /** Apply zoom limits and, when locked, keep the frame entirely inside the image. */
  function constrain(c: HeroCrop, l: SetLayout, locked: boolean): HeroCrop {
    const lim = limits(l, locked)
    const w = clamp(c.w, lim.wMin, lim.wMax)
    if (!locked) return { ...c, w, cx: clamp(c.cx, 0, 1), cy: clamp(c.cy, 0, 1) }
    const halfW = w / 2 // frame half-width, as a fraction of image width
    const halfH = (w * c.ar) / LAYOUT_ASPECT[l] / 2 // frame half-height, as a fraction of image height
    return { ...c, w, cx: clamp(c.cx, halfW, 1 - halfW), cy: clamp(c.cy, halfH, 1 - halfH) }
  }

  const update = (next: HeroCrop) => setCrops((c) => ({ ...c, [layout]: constrain(next, layout, lockToImage) }))

  /** Pull a shape's framing inside the image if it currently shows blank space. */
  function enforceLock(l: SetLayout) {
    const c = cropFor(l)
    if (!c) return
    const fixed = constrain(c, l, true)
    const eps = 1e-6
    if (Math.abs(fixed.w - c.w) > eps || Math.abs(fixed.cx - c.cx) > eps || Math.abs(fixed.cy - c.cy) > eps) {
      setCrops((prev) => ({ ...prev, [l]: fixed }))
    }
  }

  function selectLayout(l: SetLayout) {
    setLayout(l)
    if (lockToImage) enforceLock(l)
  }

  function toggleLock(on: boolean) {
    setLockToImage(on)
    if (on) enforceLock(layout)
  }

  // Frame occupies up to 80% of the stage.
  const frameW = Math.min(stage.w * 0.8, stage.h * 0.8 * a)
  const frameH = frameW / a
  const imgW = crop ? frameW / crop.w : 0
  const imgH = crop && ar ? imgW / ar : 0

  // Wheel zoom (non-passive so the page doesn't scroll).
  useEffect(() => {
    const el = stageRef.current
    if (!el || !crop) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      update({ ...crop, w: crop.w * Math.exp(e.deltaY * 0.0015) })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  function onPointerDown(e: ReactPointerEvent) {
    if (!crop) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, crop }
  }
  function onPointerMove(e: ReactPointerEvent) {
    const d = drag.current
    if (!d || !imgW) return
    update({ ...d.crop, cx: d.crop.cx - (e.clientX - d.x) / imgW, cy: d.crop.cy - (e.clientY - d.y) / imgH })
  }
  const onPointerUp = () => (drag.current = null)

  // Slider: logarithmic between zoomed-out (0) and max zoom-in (100).
  const sliderValue = crop ? (Math.log(wMax / crop.w) / Math.log(wMax / wMin)) * 100 : 0
  const fromSlider = (v: number) => wMax * Math.pow(wMin / wMax, v / 100)

  function reset() {
    setCrops((c) => {
      const next = { ...c }
      delete next[layout]
      return next
    })
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      await onSave(crops)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSaving(false)
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-full w-full max-w-3xl flex-col rounded-xl border border-neutral-800 bg-neutral-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">Hero image</h2>
            <p className="truncate text-xs text-neutral-400">{photo.relative_path}</p>
          </div>
          <div className="flex flex-wrap gap-1">
            {SET_LAYOUTS.map((l) => (
              <button
                key={l.value}
                type="button"
                onClick={() => selectLayout(l.value)}
                className={`rounded-md px-2.5 py-1 text-sm ${
                  layout === l.value ? 'bg-sky-600 text-white' : 'border border-neutral-700 hover:bg-neutral-800'
                }`}
                title={l.description}
              >
                {TAB_LABEL[l.value]}
                {crops[l.value] && <span className="ml-1 text-amber-300">•</span>}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={stageRef}
          className="relative h-[55vh] min-h-64 cursor-grab touch-none select-none overflow-hidden bg-neutral-950 active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {url && (
            <img
              src={url}
              alt=""
              draggable={false}
              onLoad={(e) => setAr(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
              className="pointer-events-none absolute max-w-none"
              style={
                crop
                  ? {
                      width: imgW,
                      height: imgH,
                      left: stage.w / 2 - crop.cx * imgW,
                      top: stage.h / 2 - crop.cy * imgH,
                    }
                  : { visibility: 'hidden' }
              }
            />
          )}
          {crop && (
            <div
              className="pointer-events-none absolute border-2 border-white/90"
              style={{
                width: frameW,
                height: frameH,
                left: (stage.w - frameW) / 2,
                top: (stage.h - frameH) / 2,
                boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
              }}
            />
          )}
          {!crop && !error && <p className="absolute inset-0 flex items-center justify-center text-neutral-400">Loading…</p>}
        </div>

        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-neutral-400">Zoom</span>
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={sliderValue}
              disabled={!crop}
              onChange={(e) => crop && update({ ...crop, w: fromSlider(Number(e.target.value)) })}
              className="flex-1 accent-sky-500"
            />
            <Button onClick={reset} disabled={!crops[layout]}>Reset</Button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-300">
            <input
              type="checkbox"
              className="accent-sky-500"
              checked={lockToImage}
              onChange={(e) => toggleLock(e.target.checked)}
            />
            Keep frame inside the image (no blank space)
          </label>
          <p className="text-xs text-neutral-500">
            Drag to position, scroll or use the slider to zoom. Each shape is framed separately; shapes marked
            <span className="text-amber-300"> • </span>are customised; others follow your customised framing (or
            automatic framing if none).
            {usage.map((u) => (
              <span key={u.where} className="block">
                {u.where}: <b>{TAB_LABEL[u.layout]}</b>
              </span>
            ))}
          </p>
          <ErrorText>{error}</ErrorText>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={saving || !crop}>
              {saving ? 'Saving…' : 'Use as hero image'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
