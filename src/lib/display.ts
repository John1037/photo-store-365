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

export function getLayout(settings: Json | undefined): SetLayout {
  const value =
    settings && typeof settings === 'object' && !Array.isArray(settings) ? settings.layout : undefined
  return SET_LAYOUTS.some((l) => l.value === value) ? (value as SetLayout) : DEFAULT_SET_LAYOUT
}
