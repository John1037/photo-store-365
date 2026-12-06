import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { deleteRow, libraryKey, photosKey, setSetCover, useLibrary, usePhotos, type Photo } from '../lib/api'
import { removeSetHandle } from '../lib/folders'
import { useSetFolder } from '../lib/hooks'
import { getLayout, parseCrops, type HeroCrops } from '../lib/display'
import HeroEditor from '../components/HeroEditor'
import { albumCover } from '../lib/covers'
import { PhotoGrid, PhotoTile } from '../components/PhotoTile'
import { scanSet } from '../lib/scan'
import { formatDate, plural } from '../lib/util'
import Lightbox from '../components/Lightbox'
import { EditDetailsDialog } from '../components/Dialogs'
import { Button, Crumbs, EmptyState, ErrorText, PageHeader } from '../components/ui'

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
  const [pickingHero, setPickingHero] = useState(false)
  const [heroPhoto, setHeroPhoto] = useState<Photo | null>(null)

  useEffect(() => {
    if (!pickingHero) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPickingHero(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pickingHero])

  if (isLoading || !lib) return <p className="text-neutral-400">Loading…</p>
  const set = lib.sets.find((s) => s.id === setId)
  if (!set) return <EmptyState>Set not found.</EmptyState>
  const album = lib.albums.find((a) => a.id === set.album_id)
  const project = album && lib.projects.find((p) => p.id === album.project_id)
  const list = photos.data ?? []
  const layout = getLayout(set.settings)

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

  async function saveHero(photo: Photo, crops: HeroCrops) {
    await setSetCover(setId, photo.id, crops)
    await qc.invalidateQueries({ queryKey: libraryKey })
    setHeroPhoto(null)
  }

  const open = (index: number, play = false) => withFolder(() => setLightbox({ index, play }))
  const startHeroPick = () => withFolder(() => setPickingHero(true))
  const onTileClick = (photo: Photo, index: number) => {
    if (!pickingHero) return open(index)
    setPickingHero(false)
    setHeroPhoto(photo)
  }
  const albumLayout = album ? getLayout(album.settings) : undefined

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
            <Button onClick={() => navigate(`/sets/${setId}/settings`)}>⚙ Settings</Button>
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
        {folder.status !== 'unsupported' && folder.status !== 'loading' && list.length > 0 && (
          <Button onClick={startHeroPick} disabled={pickingHero}>★ Hero image</Button>
        )}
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
      {pickingHero && (
        <div className="sticky top-0 z-20 mb-3 flex items-center gap-3 rounded-lg border border-amber-500/50 bg-amber-950/90 px-3 py-2 text-sm text-amber-200">
          <span className="flex-1">Click a photo to use as the hero image.</span>
          <Button onClick={() => setPickingHero(false)}>Cancel</Button>
        </div>
      )}
      <ErrorText>{error || photos.error?.message}</ErrorText>

      {photos.isLoading ? (
        <p className="text-neutral-400">Loading photos…</p>
      ) : list.length === 0 ? (
        <EmptyState>No photos found. Make sure the folder contains JPEG, PNG, WebP, GIF or AVIF files, then rescan.</EmptyState>
      ) : (
        <PhotoGrid layout={layout}>
          {list.map((p, i) => (
            <PhotoTile
              key={p.id}
              setId={setId}
              photo={p}
              layout={layout}
              dir={folder.status === 'granted' ? folder.handle : undefined}
              onOpen={() => onTileClick(p, i)}
              selecting={pickingHero}
              isHero={p.id === set.cover_photo_id}
            />
          ))}
        </PhotoGrid>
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
      {heroPhoto && folder.handle && (
        <HeroEditor
          photo={heroPhoto}
          dir={folder.handle}
          initialCrops={heroPhoto.id === set.cover_photo_id ? parseCrops(set.cover_crops) : {}}
          initialLayout={albumLayout ?? 'square-crop'}
          usage={[
            ...(albumLayout ? [{ where: 'Album page cards', layout: albumLayout }] : []),
            ...(project && album && albumCover(album, lib.sets)?.setId === set.id
              ? [{ where: 'Project page cards (this set is the album hero)', layout: getLayout(project.settings) }]
              : []),
          ]}
          onSave={(crops) => saveHero(heroPhoto, crops)}
          onClose={() => setHeroPhoto(null)}
        />
      )}
      {editing && <EditDetailsDialog table="sets" row={set} onClose={() => setEditing(false)} />}
    </div>
  )
}
