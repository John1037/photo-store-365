// Hero image resolution. Placeholder rules until hero images are defined:
// set   -> its cover photo (first photo by default)
// album -> its chosen cover set, else first set with a cover
// project -> its chosen cover set, else first album with a cover
import type { Album, CoverPhoto, Project, SetWithCover } from './api'

export type CoverRef = { setId: string; photo: CoverPhoto } | null

export function setCover(set: SetWithCover | undefined): CoverRef {
  return set?.cover ? { setId: set.id, photo: set.cover } : null
}

export function albumCover(album: Album, sets: SetWithCover[]): CoverRef {
  const own = sets.filter((s) => s.album_id === album.id)
  const chosen = own.find((s) => s.id === album.cover_set_id && s.cover)
  return setCover(chosen ?? own.find((s) => s.cover))
}

export function projectCover(project: Project, albums: Album[], sets: SetWithCover[]): CoverRef {
  const chosen = sets.find((s) => s.id === project.cover_set_id && s.cover)
  if (chosen) return setCover(chosen)
  for (const album of albums.filter((a) => a.project_id === project.id)) {
    const c = albumCover(album, sets)
    if (c) return c
  }
  return null
}
