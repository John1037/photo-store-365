// Thumbnails are generated in the browser and cached in IndexedDB, keyed by
// file identity (path + size + mtime) so edited files get fresh thumbnails.
import { createStore, get, set } from 'idb-keyval'
import { createLimiter } from './util'

export type ThumbEntry = { blob: Blob; width: number; height: number }

const thumbStore = createStore('ps365-thumbs', 'thumbs')
const THUMB_MAX_EDGE = 480
const limit = createLimiter(4)

export function thumbKey(setId: string, relativePath: string, size: number | null, modifiedMs: number | null) {
  return `${setId}|${relativePath}|${size ?? ''}|${modifiedMs ?? ''}`
}

export function getCachedThumb(key: string) {
  return get<ThumbEntry>(key, thumbStore)
}

async function makeThumb(file: File): Promise<ThumbEntry> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap
  const scale = Math.min(1, THUMB_MAX_EDGE / Math.max(width, height))
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas not available')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })
  return { blob, width, height }
}

/** Returns a cached thumbnail for this exact file, generating it if needed. */
export async function thumbForFile(setId: string, relativePath: string, file: File) {
  const key = thumbKey(setId, relativePath, file.size, file.lastModified)
  const cached = await getCachedThumb(key)
  if (cached) return cached
  const entry = await limit(() => makeThumb(file))
  await set(key, entry, thumbStore)
  return entry
}
