import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'
import type { Database, Json } from './database.types'
import { naturalCompare } from './util'

type Tables = Database['public']['Tables']
export type Project = Tables['projects']['Row']
export type Album = Tables['albums']['Row']
export type PhotoSet = Tables['sets']['Row']
export type Photo = Tables['photos']['Row']
export type CoverPhoto = Pick<Photo, 'id' | 'relative_path' | 'file_size' | 'file_modified_at'>
export type SetWithCover = PhotoSet & { cover: CoverPhoto | null }
export type Library = { projects: Project[]; albums: Album[]; sets: SetWithCover[] }

/** Value used in parent <select>s for "create a new one". */
export const NEW_OPTION = '__new__'

export const libraryKey = ['library'] as const
export const photosKey = (setId: string) => ['photos', setId] as const

function check<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message)
  return res.data as NonNullable<T>
}

// The whole hierarchy (minus photos) is small, so load it in one go and
// derive each page from it. Revisit if libraries grow to thousands of sets.
export function useLibrary() {
  return useQuery({
    queryKey: libraryKey,
    queryFn: async (): Promise<Library> => {
      const [projects, albums, sets] = await Promise.all([
        supabase.from('projects').select('*'),
        supabase.from('albums').select('*'),
        supabase
          .from('sets')
          .select('*, cover:photos!sets_cover_photo_fk(id, relative_path, file_size, file_modified_at)'),
      ])
      const byName = <T extends { name: string }>(rows: T[]) => rows.sort((a, b) => naturalCompare(a.name, b.name))
      return {
        projects: byName(check(projects)),
        albums: byName(check(albums)),
        sets: byName(check(sets) as unknown as SetWithCover[]),
      }
    },
  })
}

export function usePhotos(setId: string) {
  return useQuery({
    queryKey: photosKey(setId),
    queryFn: async () => {
      const rows = check(
        await supabase.from('photos').select('*').eq('set_id', setId).eq('missing', false).limit(5000),
      )
      return rows.sort((a, b) => a.sort_order - b.sort_order || naturalCompare(a.relative_path, b.relative_path))
    },
  })
}

type Details = { name: string; description?: string | null }

export async function createProject(input: Details) {
  return check(await supabase.from('projects').insert(input).select().single())
}

export async function createAlbum(input: Details & { project_id: string }) {
  return check(await supabase.from('albums').insert(input).select().single())
}

export async function createSet(input: Details & { album_id: string; source_label: string }) {
  return check(await supabase.from('sets').insert({ ...input, source_type: 'local' }).select().single())
}

type Editable = 'projects' | 'albums' | 'sets'

export async function updateDetails(table: Editable, id: string, patch: Details) {
  check(await supabase.from(table).update(patch).eq('id', id).select('id'))
}

export async function deleteRow(table: Editable, id: string) {
  check(await supabase.from(table).delete().eq('id', id).select('id'))
}

/** Album hero = one of its sets' heroes; null = automatic. */
export async function setAlbumHero(albumId: string, setId: string | null) {
  check(await supabase.from('albums').update({ cover_set_id: setId }).eq('id', albumId).select('id'))
}

/** Project hero = one of its albums' heroes; null = automatic. */
export async function setProjectHero(projectId: string, albumId: string | null) {
  check(await supabase.from('projects').update({ cover_album_id: albumId }).eq('id', projectId).select('id'))
}

/** Set the hero source photo. Framing is per photo, so it is replaced (or cleared). */
export async function setSetCover(setId: string, photoId: string, crops: Record<string, Json> = {}) {
  check(await supabase.from('sets').update({ cover_photo_id: photoId, cover_crops: crops }).eq('id', setId).select('id'))
}
