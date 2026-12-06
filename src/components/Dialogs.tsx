import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  NEW_OPTION,
  createAlbum,
  createProject,
  createSet,
  libraryKey,
  updateDetails,
  useLibrary,
} from '../lib/api'
import { isFsSupported, pickFolder, saveSetHandle } from '../lib/folders'
import { scanSet } from '../lib/scan'
import { capitalizeWords } from '../lib/util'
import { Button, ErrorText, Field, Modal, Select, TextArea, TextInput } from './ui'

function errMsg(e: unknown) {
  if (e instanceof DOMException && e.name === 'AbortError') return ''
  return e instanceof Error ? e.message : String(e)
}

function Actions({ busy, label, onCancel }: { busy: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button onClick={onCancel} disabled={busy}>Cancel</Button>
      <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Working…' : label}</Button>
    </div>
  )
}

/** "Pick existing or create new" parent selector. */
function ParentPicker(props: {
  label: string
  options: { id: string; name: string }[]
  value: string
  onChange: (v: string) => void
  newName: string
  onNewName: (v: string) => void
  newLabel: string
}) {
  return (
    <>
      <Field label={props.label}>
        <Select value={props.value} onChange={(e) => props.onChange(e.target.value)} required>
          <option value="" disabled>Choose…</option>
          {props.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          <option value={NEW_OPTION}>+ Create new…</option>
        </Select>
      </Field>
      {props.value === NEW_OPTION && (
        <Field label={props.newLabel}>
          <TextInput required value={props.newName} onChange={(e) => props.onNewName(e.target.value)} />
        </Field>
      )}
    </>
  )
}

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const p = await createProject({ name: name.trim(), description: description.trim() || null })
      await qc.invalidateQueries({ queryKey: libraryKey })
      navigate(`/projects/${p.id}`)
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="New project" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><TextInput required autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Description"><TextArea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <ErrorText>{error}</ErrorText>
        <Actions busy={busy} label="Create project" onCancel={onClose} />
      </form>
    </Modal>
  )
}

export function NewAlbumDialog({ projectId, onClose }: { projectId?: string; onClose: () => void }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: lib } = useLibrary()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [project, setProject] = useState(projectId ?? (lib?.projects.length ? '' : NEW_OPTION))
  const [newProject, setNewProject] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const pid = project === NEW_OPTION ? (await createProject({ name: newProject.trim() })).id : project
      const a = await createAlbum({ project_id: pid, name: name.trim(), description: description.trim() || null })
      await qc.invalidateQueries({ queryKey: libraryKey })
      navigate(`/albums/${a.id}`)
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="New album" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><TextInput required autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Description"><TextArea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <ParentPicker
          label="Project"
          options={lib?.projects ?? []}
          value={project}
          onChange={setProject}
          newName={newProject}
          onNewName={setNewProject}
          newLabel="New project name"
        />
        <ErrorText>{error}</ErrorText>
        <Actions busy={busy} label="Create album" onCancel={onClose} />
      </form>
    </Modal>
  )
}

export function NewSetDialog({ albumId, onClose }: { albumId?: string; onClose: () => void }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: lib } = useLibrary()
  const [name, setName] = useState('')
  const [nameEdited, setNameEdited] = useState(false)
  const [capitalize, setCapitalize] = useState(true)
  const [description, setDescription] = useState('')
  const [path, setPath] = useState('')
  const [folder, setFolder] = useState<FileSystemDirectoryHandle>()
  const [album, setAlbum] = useState(albumId ?? (lib?.albums.length ? '' : NEW_OPTION))
  const [newAlbum, setNewAlbum] = useState('')
  const [project, setProject] = useState(lib?.projects.length ? '' : NEW_OPTION)
  const [newProject, setNewProject] = useState('')
  const [progress, setProgress] = useState<string>()
  const [error, setError] = useState('')

  const projectName = (id: string) => lib?.projects.find((p) => p.id === id)?.name ?? ''
  const albumOptions = (lib?.albums ?? []).map((a) => ({ id: a.id, name: `${a.name} — ${projectName(a.project_id)}` }))

  const suggestName = (folderName: string, caps: boolean) => (caps ? capitalizeWords(folderName) : folderName)

  function toggleCase() {
    const caps = !capitalize
    setCapitalize(caps)
    if (folder && !nameEdited) setName(suggestName(folder.name, caps))
  }

  async function choose() {
    setError('')
    try {
      const h = await pickFolder()
      setFolder(h)
      if (!nameEdited) setName(suggestName(h.name, capitalize))
      if (!path) setPath(h.name)
    } catch (err) {
      setError(errMsg(err))
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!folder) return setError('Choose the folder that holds this set’s photos.')
    setError('')
    setProgress('Saving…')
    try {
      let aid = album
      if (album === NEW_OPTION) {
        const pid = project === NEW_OPTION ? (await createProject({ name: newProject.trim() })).id : project
        aid = (await createAlbum({ project_id: pid, name: newAlbum.trim() })).id
      }
      const s = await createSet({
        album_id: aid,
        name: name.trim(),
        description: description.trim() || null,
        source_label: path.trim(),
      })
      await saveSetHandle(s.id, folder)
      await scanSet(s.id, folder, (d, t) => setProgress(`Scanning photos ${d}/${t}…`))
      await qc.invalidateQueries({ queryKey: libraryKey })
      navigate(`/sets/${s.id}`)
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setProgress(undefined)
    }
  }

  if (!isFsSupported()) {
    return (
      <Modal title="New set" onClose={onClose}>
        <p className="text-sm text-neutral-300">
          This browser can’t open local folders. Please use Chrome or Edge on desktop.
        </p>
        <div className="flex justify-end pt-4"><Button onClick={onClose}>Close</Button></div>
      </Modal>
    )
  }

  const busy = progress !== undefined
  return (
    <Modal title="New set" onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Folder" hint="The browser grants access to the folder you pick; it remembers it on this device.">
          <div className="flex items-center gap-2">
            <Button onClick={choose} disabled={busy}>{folder ? 'Change…' : 'Choose folder…'}</Button>
            <span className="truncate text-sm text-neutral-400">{folder?.name ?? 'No folder chosen'}</span>
          </div>
        </Field>
        <Field label="Path" hint="Full folder path, for reference (browsers can’t read it automatically).">
          <TextInput required value={path} onChange={(e) => setPath(e.target.value)} placeholder="D:\Photos\2026\Wedding" />
        </Field>
        <Field label="Set name">
          <div className="relative">
            <TextInput
              required
              className="pr-10"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setNameEdited(e.target.value !== '')
              }}
            />
            <button
              type="button"
              onClick={toggleCase}
              title={capitalize ? 'Suggested name: Capitalised Words (click for exact folder name)' : 'Suggested name: exact folder name (click to capitalise words)'}
              aria-label="Toggle suggested name capitalisation"
              className="absolute inset-y-1 right-1 w-8 rounded bg-neutral-800 text-sm font-semibold text-neutral-200 hover:bg-neutral-700"
            >
              {capitalize ? 'A' : 'a'}
            </button>
          </div>
        </Field>
        <Field label="Description"><TextArea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <ParentPicker
          label="Album"
          options={albumOptions}
          value={album}
          onChange={setAlbum}
          newName={newAlbum}
          onNewName={setNewAlbum}
          newLabel="New album name"
        />
        {album === NEW_OPTION && (
          <ParentPicker
            label="Project for new album"
            options={lib?.projects ?? []}
            value={project}
            onChange={setProject}
            newName={newProject}
            onNewName={setNewProject}
            newLabel="New project name"
          />
        )}
        <ErrorText>{error}</ErrorText>
        {progress && <p className="text-sm text-sky-400">{progress}</p>}
        <Actions busy={busy} label="Create set" onCancel={onClose} />
      </form>
    </Modal>
  )
}

export function EditDetailsDialog({
  table,
  row,
  onClose,
}: {
  table: 'projects' | 'albums' | 'sets'
  row: { id: string; name: string; description: string | null }
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [name, setName] = useState(row.name)
  const [description, setDescription] = useState(row.description ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await updateDetails(table, row.id, { name: name.trim(), description: description.trim() || null })
      await qc.invalidateQueries({ queryKey: libraryKey })
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Edit details" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><TextInput required autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Description"><TextArea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <ErrorText>{error}</ErrorText>
        <Actions busy={busy} label="Save" onCancel={onClose} />
      </form>
    </Modal>
  )
}
