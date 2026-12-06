import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { deleteRow, libraryKey, useLibrary } from '../lib/api'
import { setCover } from '../lib/covers'
import { getLayout } from '../lib/display'
import { formatDate, plural } from '../lib/util'
import { Card, CardGrid } from '../components/Cards'
import { EditDetailsDialog, NewSetDialog } from '../components/Dialogs'
import { Button, Crumbs, EmptyState, PageHeader } from '../components/ui'

export default function AlbumPage() {
  const { albumId = '' } = useParams()
  const { data: lib, isLoading } = useLibrary()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'set' | 'edit' | null>(null)

  if (isLoading || !lib) return <p className="text-neutral-400">Loading…</p>
  const album = lib.albums.find((a) => a.id === albumId)
  if (!album) return <EmptyState>Album not found.</EmptyState>
  const project = lib.projects.find((p) => p.id === album.project_id)
  const sets = lib.sets.filter((s) => s.album_id === album.id)
  const layout = getLayout(album.settings)

  async function remove() {
    if (!confirm(`Delete album “${album!.name}” and its ${plural(sets.length, 'set')}?\nPhotos on disk are not touched.`)) return
    await deleteRow('albums', album!.id)
    await qc.invalidateQueries({ queryKey: libraryKey })
    navigate(project ? `/projects/${project.id}` : '/')
  }

  return (
    <div>
      <Crumbs
        items={[
          { label: 'Projects', to: '/' },
          { label: project?.name ?? '…', to: project && `/projects/${project.id}` },
          { label: album.name },
        ]}
      />
      <PageHeader
        title={album.name}
        description={album.description}
        actions={
          <>
            <Button onClick={() => setDialog('edit')}>Edit</Button>
            <Button variant="danger" onClick={remove}>Delete</Button>
            <Button onClick={() => navigate(`/albums/${album.id}/settings`)}>⚙ Settings</Button>
            <Button variant="primary" onClick={() => setDialog('set')}>+ New set</Button>
          </>
        }
      />
      {sets.length === 0 ? (
        <EmptyState>No sets in this album yet. Add one by choosing a folder of photos.</EmptyState>
      ) : (
        <CardGrid layout={layout}>
          {sets.map((s) => (
            <Card
              key={s.id}
              layout={layout}
              to={`/sets/${s.id}`}
              title={s.name}
              cover={setCover(s)}
              meta={`${plural(s.photo_count, 'photo')} · ${formatDate(s.created_at)}`}
            />
          ))}
        </CardGrid>
      )}
      {dialog === 'set' && <NewSetDialog albumId={album.id} onClose={() => setDialog(null)} />}
      {dialog === 'edit' && <EditDetailsDialog table="albums" row={album} onClose={() => setDialog(null)} />}
    </div>
  )
}
