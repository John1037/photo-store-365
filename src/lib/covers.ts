// Hero image resolution:
// set     -> its cover photo + per-layout framing (first photo, auto framing by default)
// album   -> its chosen set's hero (cover_set_id), else first set with a hero
// project -> its chosen album's hero (cover_album_id), else first album with a hero
import type { Album, CoverPhoto, Project, SetWithCover } from './api'
import { parseCrops, type HeroCrops } from './display'

export type CoverRef = { setId: string; photo: CoverPhoto; crops: HeroCrops } | null

export function setCover(set: SetWithCover | undefined): CoverRef {
  return set?.cover ? { setId: set.id, photo: set.cover, crops: parseCrops(set.cover_crops) } : null
}

/** Automatic album hero: first set (by name) that has a hero. */
export function autoAlbumCover(album: Album, sets: SetWithCover[]): CoverRef {
  return setCover(sets.find((s) => s.album_id === album.id && s.cover))
}

export function albumCover(album: Album, sets: SetWithCover[]): CoverRef {
  const chosen = sets.find((s) => s.album_id === album.id && s.id === album.cover_set_id && s.cover)
  return chosen ? setCover(chosen) : autoAlbumCover(album, sets)
}

/** Automatic project hero: first album (by name) that has a hero. */
export function autoProjectCover(project: Project, albums: Album[], sets: SetWithCover[]): CoverRef {
  for (const album of albums.filter((a) => a.project_id === project.id)) {
    const c = albumCover(album, sets)
    if (c) return c
  }
  return null
}

export function projectCover(project: Project, albums: Album[], sets: SetWithCover[]): CoverRef {
  const chosen = albums.find((a) => a.project_id === project.id && a.id === project.cover_album_id)
  return (chosen && albumCover(chosen, sets)) || autoProjectCover(project, albums, sets)
}
