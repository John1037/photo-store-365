import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { deleteRow, libraryKey, photosKey, setSetCover, useLibrary, usePhotos, type Photo } from '../lib/api'
import { removeSetHandle } from '../lib/folders'
import { useSetFolder, useThumbUrl } from '../lib/hooks'
import { scanSet } from '../lib/scan'
import { formatDate, plural } from '../lib/util'
import Lightbox from '../components/Lightbox'
import { EditDetailsDialog } from '../components/Dialogs'
import { Button, Crumbs, EmptyState, ErrorText, PageHeader } from '../components/ui'

function Thumb({ setId, photo, dir, onOpen }: { setId: string; photo: Photo; dir?: FileSystemDirectoryHandle; onOpen: () => void }) {
  const url = useThumbUrl(setId, photo, dir)
  return (
    <button
      onClick={onOpen}
      className="aspect-square overflow-hidden rounded-md bg-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
      title={photo.relative_path}
    >
      {url && <img src={url} alt={photo.relative_path} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />}
    </button>
  )
}

export default function SetPage() {
  const { setId = '' } = useParams()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: lib, isLoading } = useLibrary()
  const photos = usePhotos(setId)
  const folder = useSetFolder(setId)
  const [scanning, setScanning] = useState<string>()
  const [error, setError] = useState('')
  const [lightbox, setLightbox] = useState<{ index: number; play: boolean } | null>(null)
  const [editing, setEditing] = useState(false)

  if (isLoading || !lib) return <p className="text-neutral-400">Loading…</p>
  const set = lib.sets.find((s) => s.id === setId)
  if (!set) return <EmptyState>Set not found.</EmptyState>
  const album = lib.albums.find((a) => a.id === set.album_id)
  const project = album && lib.projects.find((p) => p.id === album.project_id)
  const list = photos.data ?? []

  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: photosKey(setId) }), qc.invalidateQueries({ queryKey: libraryKey })])

  async function rescan(dir: FileSystemDirectoryHandle) {
    setError('')
    setScanning('Scanning…')
    try {
      const r = await scanSet(setId, dir, (d, t) => setScanning(`Scanning ${d}/${t}…`))
      await refresh()
      setScanning(r.missing ? `${plural(r.missing, 'file')} no longer in the folder` : undefined)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setScanning(undefined)
    }
  }

  async function withFolder(fn: (dir: FileSystemDirectoryHandle) => void) {
    try {
      const dir = folder.status === 'granted' ? folder.handle : folder.status === 'prompt' ? await folder.connect() : await folder.locate()
      if (dir) fn(dir)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(String(e))
    }
  }

  async function changeFolder() {
    try {
      await rescan(await folder.locate())
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(String(e))
    }
  }

  async function remove() {
    if (!confirm(`Delete set “${set!.name}”?\nPhotos on disk are not touched.`)) return
    await deleteRow('sets', set!.id)
    await removeSetHandle(set!.id)
    await qc.invalidateQueries({ queryKey: libraryKey })
    navigate(album ? `/albums/${album.id}` : '/')
  }

  async function makeCover(photo: Photo) {
    await setSetCover(setId, photo.id)
    await qc.invalidateQueries({ queryKey: libraryKey })
  }

  const open = (index: number, play = false) => withFolder(() => setLightbox({ index, play }))

  return (
    <div>
      <Crumbs
        items={[
          { label: 'Projects', to: '/' },
          { label: project?.name ?? '…', to: project && `/projects/${project.id}` },
          { label: album?.name ?? '…', to: album && `/albums/${album.id}` },
          { label: set.name },
        ]}
      />
      <PageHeader
        title={set.name}
        description={set.description}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>Edit</Button>
            <Button variant="danger" onClick={remove}>Delete</Button>
            <Button variant="primary" disabled={!list.length} onClick={() => open(0, true)}>▶ Slideshow</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm">
        <span className="text-neutral-400">
          📁 <span className="text-neutral-200">{set.source_label}</span> · {plural(set.photo_count, 'photo')} · scanned{' '}
          {formatDate(set.last_scanned_at)}
        </span>
        <span className="flex-1" />
        {folder.status === 'unsupported' && <span className="text-amber-400">Use Chrome or Edge to open local folders.</span>}
        {folder.status === 'none' && (
          <>
            <span className="text-amber-400">Folder not connected on this device.</span>
            <Button onClick={changeFolder}>Locate folder…</Button>
          </>
        )}
        {folder.status === 'prompt' && <Button onClick={() => withFolder(() => {})}>Allow access</Button>}
        {folder.status === 'granted' && (
          <>
            <Button disabled={!!scanning && scanning.startsWith('Scanning')} onClick={() => rescan(folder.handle!)}>Rescan</Button>
            <Button onClick={changeFolder}>Change folder…</Button>
          </>
        )}
      </div>
      {scanning && <p className="mb-3 text-sm text-sky-400">{scanning}</p>}
      <ErrorText>{error || photos.error?.message}</ErrorText>

      {photos.isLoading ? (
        <p className="text-neutral-400">Loading photos…</p>
      ) : list.length === 0 ? (
        <EmptyState>No photos found. Make sure the folder contains JPEG, PNG, WebP, GIF or AVIF files, then rescan.</EmptyState>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2">
          {list.map((p, i) => (
            <Thumb key={p.id} setId={setId} photo={p} dir={folder.status === 'granted' ? folder.handle : undefined} onOpen={() => open(i)} />
          ))}
        </div>
      )}

      {lightbox && folder.handle && (
        <Lightbox
          photos={list}
          dir={folder.handle}
          startIndex={lightbox.index}
          startPlaying={lightbox.play}
          coverId={set.cover_photo_id}
          onSetCover={makeCover}
          onClose={() => setLightbox(null)}
        />
      )}
      {editing && <EditDetailsDialog table="sets" row={set} onClose={() => setEditing(false)} />}
    </div>
  )
}
