import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { deleteRow, libraryKey, setProjectHero, useLibrary } from '../lib/api'
import { albumCover, autoProjectCover } from '../lib/covers'
import HeroPickerDialog from '../components/HeroPickerDialog'
import { getLayout } from '../lib/display'
import { formatDate, plural } from '../lib/util'
import { Card, CardGrid } from '../components/Cards'
import { EditDetailsDialog, NewAlbumDialog } from '../components/Dialogs'
import { Button, Crumbs, EmptyState, PageHeader } from '../components/ui'

export default function ProjectPage() {
  const { projectId = '' } = useParams()
  const { data: lib, isLoading } = useLibrary()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'album' | 'edit' | 'hero' | null>(null)

  if (isLoading || !lib) return <p className="text-neutral-400">Loading…</p>
  const project = lib.projects.find((p) => p.id === projectId)
  if (!project) return <EmptyState>Project not found.</EmptyState>
  const albums = lib.albums.filter((a) => a.project_id === project.id)
  const layout = getLayout(project.settings)
  const withHero = albums.filter((a) => albumCover(a, lib.sets))
  const heroAlbumId = (withHero.find((a) => a.id === project.cover_album_id) ?? withHero[0])?.id

  async function remove() {
    if (!confirm(`Delete project “${project!.name}” and all ${plural(albums.length, 'album')} in it?\nPhotos on disk are not touched.`)) return
    await deleteRow('projects', project!.id)
    await qc.invalidateQueries({ queryKey: libraryKey })
    navigate('/')
  }

  return (
    <div>
      <Crumbs items={[{ label: 'Projects', to: '/' }, { label: project.name }]} />
      <PageHeader
        title={project.name}
        description={project.description}
        actions={
          <>
            <Button onClick={() => setDialog('edit')}>Edit</Button>
            <Button variant="danger" onClick={remove}>Delete</Button>
            <Button onClick={() => navigate(`/projects/${project.id}/settings`)}>⚙ Settings</Button>
            <Button onClick={() => setDialog('hero')} disabled={!withHero.length}>★ Hero image</Button>
            <Button variant="primary" onClick={() => setDialog('album')}>+ New album</Button>
          </>
        }
      />
      {albums.length === 0 ? (
        <EmptyState>No albums in this project yet.</EmptyState>
      ) : (
        <CardGrid layout={layout}>
          {albums.map((a) => {
            const sets = lib.sets.filter((s) => s.album_id === a.id)
            const photos = sets.reduce((n, s) => n + s.photo_count, 0)
            return (
              <Card
                key={a.id}
                layout={layout}
                to={`/albums/${a.id}`}
                title={a.name}
                cover={albumCover(a, lib.sets)}
                meta={`${plural(sets.length, 'set')} · ${plural(photos, 'photo')} · ${formatDate(a.created_at)}`}
                starred={a.id === heroAlbumId}
              />
            )
          })}
        </CardGrid>
      )}
      {dialog === 'hero' && (
        <HeroPickerDialog
          title="Project hero image"
          intro={`Choose which album’s hero image represents “${project.name}”.`}
          options={withHero.map((a) => ({ id: a.id, label: a.name, cover: albumCover(a, lib.sets) }))}
          currentId={project.cover_album_id}
          autoCover={autoProjectCover(project, lib.albums, lib.sets)}
          autoLabel="First album with a hero"
          layout={getLayout(undefined)}
          layoutWhere="the Projects page"
          onChoose={async (id) => {
            await setProjectHero(project.id, id)
            await qc.invalidateQueries({ queryKey: libraryKey })
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'album' && <NewAlbumDialog projectId={project.id} onClose={() => setDialog(null)} />}
      {dialog === 'edit' && <EditDetailsDialog table="projects" row={project} onClose={() => setDialog(null)} />}
    </div>
  )
}
