// Account settings + cascading project/album/set settings.
import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'
import type { Json } from './database.types'

export type Cascade = 'self' | 'all' | 'uncustomized'
export type UserSettings = { project_cascade: Cascade; album_cascade: Cascade }
export type SettingsPatch = Record<string, Json>

export const DEFAULT_USER_SETTINGS: UserSettings = { project_cascade: 'uncustomized', album_cascade: 'uncustomized' }
export const userSettingsKey = ['user-settings'] as const

export const CASCADE_OPTIONS: Record<'project' | 'album', { value: Cascade; label: string }[]> = {
  project: [
    { value: 'self', label: 'Apply to project only' },
    { value: 'all', label: 'Apply to all albums in the project' },
    { value: 'uncustomized', label: 'Apply to all albums in the project that do not have custom album settings' },
  ],
  album: [
    { value: 'self', label: 'Apply to album only' },
    { value: 'all', label: 'Apply to all sets in the album' },
    { value: 'uncustomized', label: 'Apply to all sets in the album that do not have custom set settings' },
  ],
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

export async function fetchUserSettings(): Promise<UserSettings> {
  const { data, error } = await supabase.from('user_settings').select('project_cascade, album_cascade').maybeSingle()
  fail(error)
  return (data as UserSettings | null) ?? DEFAULT_USER_SETTINGS
}

export function useUserSettings() {
  return useQuery({ queryKey: userSettingsKey, queryFn: fetchUserSettings })
}

export async function saveUserSettings(patch: Partial<UserSettings>) {
  const current = await fetchUserSettings()
  const { error } = await supabase.from('user_settings').upsert({ ...current, ...patch }, { onConflict: 'user_id' })
  fail(error)
}

const merge = (settings: Json, patch: SettingsPatch): { [key: string]: Json | undefined } => ({
  ...(settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {}),
  ...patch,
})

/** Push a settings change down to an album's sets. */
async function cascadeToSets(albumId: string, patch: SettingsPatch, mode: Cascade) {
  if (mode === 'self') return
  let q = supabase.from('sets').select('id, settings').eq('album_id', albumId)
  if (mode === 'uncustomized') q = q.eq('settings_custom', false)
  const { data, error } = await q
  fail(error)
  for (const s of data ?? []) {
    const res = await supabase.from('sets').update({ settings: merge(s.settings, patch), settings_custom: false }).eq('id', s.id)
    fail(res.error)
  }
}

/** Change project settings; cascades to albums (and on to their sets) per the user's account settings. */
export async function updateProjectSettings(projectId: string, patch: SettingsPatch, prefs?: UserSettings) {
  const p = prefs ?? (await fetchUserSettings())
  const proj = await supabase.from('projects').select('settings').eq('id', projectId).single()
  fail(proj.error)
  fail((await supabase.from('projects').update({ settings: merge(proj.data!.settings, patch) }).eq('id', projectId)).error)
  if (p.project_cascade === 'self') return

  let q = supabase.from('albums').select('id, settings').eq('project_id', projectId)
  if (p.project_cascade === 'uncustomized') q = q.eq('settings_custom', false)
  const { data, error } = await q
  fail(error)
  for (const a of data ?? []) {
    fail((await supabase.from('albums').update({ settings: merge(a.settings, patch), settings_custom: false }).eq('id', a.id)).error)
    await cascadeToSets(a.id, patch, p.album_cascade)
  }
}

/** Change album settings directly (marks it custom); cascades to sets per account settings. */
export async function updateAlbumSettings(albumId: string, patch: SettingsPatch, prefs?: UserSettings) {
  const p = prefs ?? (await fetchUserSettings())
  const album = await supabase.from('albums').select('settings').eq('id', albumId).single()
  fail(album.error)
  fail((await supabase.from('albums').update({ settings: merge(album.data!.settings, patch), settings_custom: true }).eq('id', albumId)).error)
  await cascadeToSets(albumId, patch, p.album_cascade)
}

/** Change set settings directly (marks it custom). */
export async function updateSetSettings(setId: string, patch: SettingsPatch) {
  const s = await supabase.from('sets').select('settings').eq('id', setId).single()
  fail(s.error)
  fail((await supabase.from('sets').update({ settings: merge(s.data!.settings, patch), settings_custom: true }).eq('id', setId)).error)
}
