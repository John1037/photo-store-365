// Sync a set's folder contents into the photos table.
import { supabase } from './supabase'
import { listImageFiles } from './folders'
import { thumbForFile } from './thumbnails'
import { naturalCompare } from './util'

const UPSERT_CHUNK = 500

export async function scanSet(
  setId: string,
  dir: FileSystemDirectoryHandle,
  onProgress?: (done: number, total: number) => void,
) {
  const files = await listImageFiles(dir)
  onProgress?.(0, files.length)
  let done = 0

  // Read file info and warm the thumbnail cache (which also yields dimensions).
  const rows = await Promise.all(
    files.map(async (fh) => {
      const file = await fh.getFile()
      let dims: { width: number; height: number } | null = null
      try {
        dims = await thumbForFile(setId, fh.name, file)
      } catch {
        // Undecodable file: keep the row, just without dimensions/thumbnail.
      }
      onProgress?.(++done, files.length)
      return {
        set_id: setId,
        relative_path: fh.name,
        file_size: file.size,
        mime_type: file.type || null,
        file_modified_at: new Date(file.lastModified).toISOString(),
        width: dims?.width ?? null,
        height: dims?.height ?? null,
        missing: false,
      }
    }),
  )

  const existing = await supabase.from('photos').select('id, relative_path').eq('set_id', setId)
  if (existing.error) throw new Error(existing.error.message)

  const saved: { id: string; relative_path: string }[] = []
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const res = await supabase
      .from('photos')
      .upsert(rows.slice(i, i + UPSERT_CHUNK), { onConflict: 'set_id,relative_path' })
      .select('id, relative_path')
    if (res.error) throw new Error(res.error.message)
    saved.push(...res.data)
  }

  const found = new Set(rows.map((r) => r.relative_path))
  const missingIds = existing.data.filter((p) => !found.has(p.relative_path)).map((p) => p.id)
  if (missingIds.length) {
    const res = await supabase.from('photos').update({ missing: true }).in('id', missingIds)
    if (res.error) throw new Error(res.error.message)
  }

  const setRow = await supabase.from('sets').select('cover_photo_id').eq('id', setId).single()
  if (setRow.error) throw new Error(setRow.error.message)
  let cover = setRow.data.cover_photo_id
  if (!cover || missingIds.includes(cover)) {
    cover = saved.sort((a, b) => naturalCompare(a.relative_path, b.relative_path))[0]?.id ?? null
  }

  const upd = await supabase
    .from('sets')
    .update({ photo_count: rows.length, last_scanned_at: new Date().toISOString(), cover_photo_id: cover })
    .eq('id', setId)
  if (upd.error) throw new Error(upd.error.message)

  return { found: rows.length, missing: missingIds.length }
}
