import { useState } from 'react'
import { useLibrary } from '../lib/api'
import { projectCover } from '../lib/covers'
import { formatDate, plural } from '../lib/util'
import { Card, CardGrid } from '../components/Cards'
import { NewProjectDialog, NewSetDialog } from '../components/Dialogs'
import { Button, EmptyState, ErrorText, PageHeader } from '../components/ui'

export default function ProjectsPage() {
  const { data: lib, error, isLoading } = useLibrary()
  const [dialog, setDialog] = useState<'project' | 'set' | null>(null)

  return (
    <div>
      <PageHeader
        title="Projects"
        actions={
          <>
            <Button onClick={() => setDialog('set')}>+ New set</Button>
            <Button variant="primary" onClick={() => setDialog('project')}>+ New project</Button>
          </>
        }
      />
      {isLoading && <p className="text-neutral-400">Loading…</p>}
      <ErrorText>{error?.message}</ErrorText>
      {lib && lib.projects.length === 0 && (
        <EmptyState>
          No projects yet. Create a project, or jump straight to <b>New set</b> to add a folder of photos —
          you can create its album and project along the way.
        </EmptyState>
      )}
      {lib && (
        <CardGrid>
          {lib.projects.map((p) => {
            const albums = lib.albums.filter((a) => a.project_id === p.id)
            return (
              <Card
                key={p.id}
                to={`/projects/${p.id}`}
                title={p.name}
                cover={projectCover(p, lib.albums, lib.sets)}
                meta={`${plural(albums.length, 'album')} · ${formatDate(p.created_at)}`}
              />
            )
          })}
        </CardGrid>
      )}
      {dialog === 'project' && <NewProjectDialog onClose={() => setDialog(null)} />}
      {dialog === 'set' && <NewSetDialog onClose={() => setDialog(null)} />}
    </div>
  )
}
