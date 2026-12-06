// Display settings for how photos in a set are laid out.
import type { Json } from './database.types'

export type SetLayout = 'square-crop' | 'square-fit' | 'landscape-width' | 'portrait-height'

export const DEFAULT_SET_LAYOUT: SetLayout = 'square-crop'

export const SET_LAYOUTS: { value: SetLayout; label: string; description: string }[] = [
  { value: 'square-crop', label: 'Square — fill and crop', description: 'Fit to the shortest side and crop the rest.' },
  { value: 'square-fit', label: 'Square — fit whole photo', description: 'Fit to the longest side and leave blank space.' },
  { value: 'landscape-width', label: 'Landscape — fit to width', description: 'Photo fills the width; crops or leaves space top and bottom as needed.' },
  { value: 'portrait-height', label: 'Portrait — fit to height', description: 'Photo fills the height; crops or leaves space at the sides as needed.' },
]

/** Tile (container) and image classes for each layout. */
export const LAYOUT_CLASSES: Record<SetLayout, { tile: string; img: string; minTile: number }> = {
  'square-crop': { tile: 'aspect-square', img: 'h-full w-full object-cover', minTile: 140 },
  'square-fit': { tile: 'aspect-square', img: 'h-full w-full object-contain', minTile: 140 },
  'landscape-width': { tile: 'aspect-[4/3]', img: 'w-full h-auto max-w-none', minTile: 200 },
  'portrait-height': { tile: 'aspect-[3/4]', img: 'h-full w-auto max-w-none', minTile: 130 },
}

/** Card widths: landscape cards are wider, portrait cards narrower (and taller). */
export const CARD_MIN_WIDTH: Record<SetLayout, number> = {
  'square-crop': 220,
  'square-fit': 220,
  'landscape-width': 280,
  'portrait-height': 180,
}

/** Frame aspect ratio (width / height) for each layout. */
export const LAYOUT_ASPECT: Record<SetLayout, number> = {
  'square-crop': 1,
  'square-fit': 1,
  'landscape-width': 4 / 3,
  'portrait-height': 3 / 4,
}

// ---------------------------------------------------------------------------
// Hero image framing. Resolution-independent:
//   cx, cy  image point (0..1) at the centre of the frame
//   w       frame width as a fraction of image width (smaller = zoomed in)
//   ar      image aspect ratio (width / height)
// ---------------------------------------------------------------------------
export type HeroCrop = { cx: number; cy: number; w: number; ar: number }
export type HeroCrops = Partial<Record<SetLayout, HeroCrop>>

/** w at which the image exactly covers / exactly fits inside a frame of aspect `a`. */
export const coverW = (a: number, ar: number) => Math.min(1, a / ar)
export const containW = (a: number, ar: number) => Math.max(1, a / ar)

/** Framing that reproduces the layout's automatic behaviour. */
export function defaultCrop(layout: SetLayout, ar: number): HeroCrop {
  const a = LAYOUT_ASPECT[layout]
  const w = {
    'square-crop': coverW(a, ar),
    'square-fit': containW(a, ar),
    'landscape-width': 1,
    'portrait-height': a / ar,
  }[layout]
  return { cx: 0.5, cy: 0.5, w, ar }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** True if the frame (of aspect `a`) lies entirely inside the image. */
function frameInside(c: HeroCrop, a: number) {
  const eps = 1e-3
  const hw = c.w / 2
  const hh = (c.w * c.ar) / a / 2
  return c.cx - hw >= -eps && c.cx + hw <= 1 + eps && c.cy - hh >= -eps && c.cy + hh <= 1 + eps
}

/**
 * Framing to use for `layout`: the user's framing for that shape if set, otherwise
 * derived from a framing they made for another shape (same centre, area-preserving
 * zoom; kept inside the image if the source was). Undefined = automatic framing.
 */
export function resolveCrop(crops: HeroCrops, layout: SetLayout): HeroCrop | undefined {
  if (crops[layout]) return crops[layout]
  const at = LAYOUT_ASPECT[layout]
  const custom = SET_LAYOUTS.flatMap((l) => (crops[l.value] ? [[l.value, crops[l.value]!] as const] : []))
  const source = custom.find(([l]) => LAYOUT_ASPECT[l] === at) ?? custom[0]
  if (!source) return undefined
  const [sl, c] = source
  const as = LAYOUT_ASPECT[sl]
  const w = c.w * Math.sqrt(at / as)
  if (!frameInside(c, as)) return { ...c, w }
  const wIn = Math.min(w, coverW(at, c.ar))
  const hw = wIn / 2
  const hh = (wIn * c.ar) / at / 2
  return { ...c, w: wIn, cx: clamp(c.cx, hw, 1 - hw), cy: clamp(c.cy, hh, 1 - hh) }
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function parseCrops(json: Json | undefined): HeroCrops {
  const out: HeroCrops = {}
  if (!json || typeof json !== 'object' || Array.isArray(json)) return out
  for (const l of SET_LAYOUTS) {
    const c = json[l.value] as Record<string, unknown> | undefined
    if (c && isNum(c.cx) && isNum(c.cy) && isNum(c.w) && isNum(c.ar) && c.w > 0 && c.ar > 0) {
      out[l.value] = { cx: c.cx, cy: c.cy, w: c.w, ar: c.ar }
    }
  }
  return out
}

/** CSS for an absolutely positioned <img> inside a relative box of aspect `a`. */
export function cropStyle(crop: HeroCrop, a: number) {
  const wPct = 100 / crop.w
  return {
    width: `${wPct}%`,
    height: 'auto',
    maxWidth: 'none',
    left: `${50 - crop.cx * wPct}%`,
    top: `${50 - (crop.cy * wPct * a) / crop.ar}%`,
  } as const
}

export function getLayout(settings: Json | undefined): SetLayout {
  const value =
    settings && typeof settings === 'object' && !Array.isArray(settings) ? settings.layout : undefined
  return SET_LAYOUTS.some((l) => l.value === value) ? (value as SetLayout) : DEFAULT_SET_LAYOUT
}
