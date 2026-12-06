import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { libraryKey, useLibrary, usePhotos, type Library } from '../lib/api'
import { albumCover, setCover } from '../lib/covers'
import { SET_LAYOUTS, getLayout, type SetLayout } from '../lib/display'
import {
  CASCADE_OPTIONS,
  updateAlbumSettings,
  updateProjectSettings,
  updateSetSettings,
  useUserSettings,
} from '../lib/settings'
import { plural } from '../lib/util'
import { Card, CardGrid } from '../components/Cards'
import { PhotoGrid, PhotoTile } from '../components/PhotoTile'
import { Button, Crumbs, EmptyState, ErrorText, PageHeader } from '../components/ui'

export type SettingsKind = 'project' | 'album' | 'set'

const PREVIEW_COUNT = 6

const COPY: Record<SettingsKind, { title: string; section: string; noun: string }> = {
  project: { title: 'Project settings', section: 'Album card display', noun: 'albums' },
  album: { title: 'Album settings', section: 'Set card display', noun: 'sets' },
  set: { title: 'Set settings', section: 'Photo display', noun: 'photos' },
}

/** Resolve the item being edited plus its breadcrumb trail. */
function resolve(kind: SettingsKind, id: string, lib: Library) {
  if (kind === 'project') {
    const project = lib.projects.find((p) => p.id === id)
    return project && { item: project, path: `/projects/${id}`, crumbs: [] as { label: string; to?: string }[] }
  }
  if (kind === 'album') {
    const album = lib.albums.find((a) => a.id === id)
    if (!album) return undefined
    const project = lib.projects.find((p) => p.id === album.project_id)
    return { item: album, path: `/albums/${id}`, crumbs: [{ label: project?.name ?? '…', to: project && `/projects/${project.id}` }] }
  }
  const set = lib.sets.find((s) => s.id === id)
  if (!set) return undefined
  const album = lib.albums.find((a) => a.id === set.album_id)
  const project = album && lib.projects.find((p) => p.id === album.project_id)
  return {
    item: set,
    path: `/sets/${id}`,
    crumbs: [
      { label: project?.name ?? '…', to: project && `/projects/${project.id}` },
      { label: album?.name ?? '…', to: album && `/albums/${album.id}` },
    ],
  }
}

function Preview({ kind, id, layout, lib }: { kind: SettingsKind; id: string; layout: SetLayout; lib: Library }) {
  const photos = usePhotos(kind === 'set' ? id : '')

  if (kind === 'set') {
    const preview = (photos.data ?? []).slice(0, PREVIEW_COUNT)
    if (!preview.length) return <p className="text-sm text-neutral-500">No photos in this set to preview.</p>
    return (
      <PhotoGrid layout={layout}>
        {preview.map((p) => <PhotoTile key={p.id} setId={id} photo={p} layout={layout} />)}
      </PhotoGrid>
    )
  }

  const cards =
    kind === 'album'
      ? lib.sets.filter((s) => s.album_id === id).map((s) => ({ id: s.id, title: s.name, cover: setCover(s), meta: plural(s.photo_count, 'photo') }))
      : lib.albums.filter((a) => a.project_id === id).map((a) => ({
          id: a.id,
          title: a.name,
          cover: albumCover(a, lib.sets),
          meta: plural(lib.sets.filter((s) => s.album_id === a.id).length, 'set'),
        }))
  if (!cards.length) return <p className="text-sm text-neutral-500">Nothing here yet to preview.</p>
  return (
    <CardGrid layout={layout}>
      {cards.slice(0, PREVIEW_COUNT).map((c) => <Card key={c.id} title={c.title} cover={c.cover} meta={c.meta} layout={layout} />)}
    </CardGrid>
  )
}

export default function DisplaySettingsPage({ kind }: { kind: SettingsKind }) {
  const params = useParams()
  const id = params.projectId ?? params.albumId ?? params.setId ?? ''
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: lib, isLoading } = useLibrary()
  const { data: prefs } = useUserSettings()
  const [choice, setChoice] = useState<SetLayout>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (isLoading || !lib) return <p className="text-neutral-400">Loading…</p>
  const target = resolve(kind, id, lib)
  if (!target) return <EmptyState>Not found.</EmptyState>
  const { item, path, crumbs } = target
  const copy = COPY[kind]
  const saved = getLayout(item.settings)
  const layout = choice ?? saved

  const cascade =
    kind === 'project' ? prefs?.project_cascade : kind === 'album' ? prefs?.album_cascade : undefined
  const cascadeLabel = cascade && CASCADE_OPTIONS[kind as 'project' | 'album'].find((o) => o.value === cascade)?.label

  async function save() {
    setSaving(true)
    setError('')
    try {
      const patch = { layout }
      if (kind === 'project') await updateProjectSettings(id, patch, prefs)
      else if (kind === 'album') await updateAlbumSettings(id, patch, prefs)
      else await updateSetSettings(id, patch)
      await qc.invalidateQueries({ queryKey: libraryKey })
      navigate(path)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setSaving(false)
    }
  }

  return (
    <div className="max-w-4xl">
      <Crumbs
        items={[{ label: 'Projects', to: '/' }, ...crumbs, { label: item.name, to: path }, { label: 'Settings' }]}
      />
      <PageHeader
        title={copy.title}
        description={`Display options for “${item.name}”.`}
        actions={
          <>
            <Button onClick={() => navigate(path)} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={saving || layout === saved}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        }
      />

      <section className="rounded-xl border border-neutral-800 bg-neutral-900 p-5">
        <h2 className="mb-1 text-lg font-semibold">{copy.section}</h2>
        <p className="mb-3 text-sm text-neutral-400">
          {kind === 'set' ? 'How photos are shown in this set.' : `How the hero image is shown on each of the ${copy.noun}’ cards.`}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SET_LAYOUTS.map((l, i) => (
            <label
              key={l.value}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                layout === l.value ? 'border-sky-500 bg-sky-500/10' : 'border-neutral-800 hover:border-neutral-600'
              }`}
            >
              <input
                type="radio"
                name="layout"
                className="mt-1 accent-sky-500"
                checked={layout === l.value}
                onChange={() => setChoice(l.value)}
              />
              <span>
                <span className="block text-sm font-medium">{i + 1}. {l.label}</span>
                <span className="block text-xs text-neutral-400">{l.description}</span>
              </span>
            </label>
          ))}
        </div>

        <h3 className="mb-2 mt-6 text-sm font-medium text-neutral-300">Preview</h3>
        <Preview kind={kind} id={id} layout={layout} lib={lib} />

        {cascadeLabel && (
          <p className="mt-4 text-xs text-neutral-500">
            On save: {cascadeLabel.toLowerCase()} (change this in Account Settings).
          </p>
        )}
        <ErrorText>{error}</ErrorText>
      </section>
    </div>
  )
}
