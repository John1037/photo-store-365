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
import { isFsSupported, joinPathLabel, listImageFiles, listSubfolders, pickFolder, saveSetHandle } from '../lib/folders'
import { scanSet } from '../lib/scan'
import { capitalizeWords, plural } from '../lib/util'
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

const suggestName = (folderName: string, caps: boolean) => (caps ? capitalizeWords(folderName) : folderName)

/** Text input with an A/a toggle: capitalised vs exact folder-name suggestions. */
function SuggestedNameInput({
  value,
  onChange,
  capitalize,
  onToggle,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  capitalize: boolean
  onToggle: () => void
  autoFocus?: boolean
}) {
  return (
    <div className="relative">
      <TextInput required autoFocus={autoFocus} className="pr-10" value={value} onChange={(e) => onChange(e.target.value)} />
      <button
        type="button"
        onClick={onToggle}
        title={capitalize ? 'Suggested names: Capitalised Words (click for exact folder names)' : 'Suggested names: exact folder names (click to capitalise words)'}
        aria-label="Toggle suggested name capitalisation"
        className="absolute inset-y-1 right-1 w-8 rounded bg-neutral-800 text-sm font-semibold text-neutral-200 hover:bg-neutral-700"
      >
        {capitalize ? 'A' : 'a'}
      </button>
    </div>
  )
}

type SubfolderRow = { handle: FileSystemDirectoryHandle; imageCount: number; selected: boolean }

export function NewAlbumDialog({ projectId, onClose }: { projectId?: string; onClose: () => void }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: lib } = useLibrary()
  const [name, setName] = useState('')
  const [nameEdited, setNameEdited] = useState(false)
  const [capitalize, setCapitalize] = useState(true)
  const [description, setDescription] = useState('')
  const [project, setProject] = useState(projectId ?? (lib?.projects.length ? '' : NEW_OPTION))
  const [newProject, setNewProject] = useState('')
  const [folder, setFolder] = useState<FileSystemDirectoryHandle>()
  const [path, setPath] = useState('')
  const [subfolders, setSubfolders] = useState<SubfolderRow[]>()
  const [progress, setProgress] = useState<string>()
  const [error, setError] = useState('')
  const [failedAlbumId, setFailedAlbumId] = useState<string>()

  const selected = subfolders?.filter((s) => s.selected) ?? []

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
      setSubfolders(undefined)
      if (!nameEdited) setName(suggestName(h.name, capitalize))
      if (!path) setPath(h.name)
      setProgress('Reading subfolders…')
      const dirs = await listSubfolders(h)
      const rows = await Promise.all(
        dirs.map(async (d) => {
          const imageCount = (await listImageFiles(d)).length
          return { handle: d, imageCount, selected: imageCount > 0 }
        }),
      )
      setSubfolders(rows)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setProgress(undefined)
    }
  }

  function clearFolder() {
    setFolder(undefined)
    setSubfolders(undefined)
  }

  const toggleRow = (i: number) =>
    setSubfolders((rows) => rows?.map((r, j) => (j === i ? { ...r, selected: !r.selected } : r)))
  const setAll = (on: boolean) => setSubfolders((rows) => rows?.map((r) => ({ ...r, selected: on })))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setProgress('Saving…')
    const failures: string[] = []
    let albumId: string | undefined
    try {
      const pid = project === NEW_OPTION ? (await createProject({ name: newProject.trim() })).id : project
      albumId = (await createAlbum({ project_id: pid, name: name.trim(), description: description.trim() || null })).id

      for (const [i, row] of selected.entries()) {
        const setTitle = suggestName(row.handle.name, capitalize)
        const label = `Set ${i + 1}/${selected.length} “${setTitle}”`
        setProgress(`${label}: creating…`)
        try {
          const s = await createSet({
            album_id: albumId,
            name: setTitle,
            source_label: joinPathLabel(path || folder!.name, row.handle.name),
          })
          await saveSetHandle(s.id, row.handle)
          await scanSet(s.id, row.handle, (d, t) => setProgress(`${label}: scanning ${d}/${t}…`))
        } catch (err) {
          failures.push(`${setTitle}: ${errMsg(err)}`)
        }
      }

      await qc.invalidateQueries({ queryKey: libraryKey })
      if (failures.length) {
        setError(`Album created, but ${plural(failures.length, 'set')} failed:\n${failures.join('\n')}`)
        setFailedAlbumId(albumId)
        setProgress(undefined)
        return
      }
      navigate(`/albums/${albumId}`)
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setProgress(undefined)
      if (albumId) {
        await qc.invalidateQueries({ queryKey: libraryKey })
        setFailedAlbumId(albumId)
      }
    }
  }

  const busy = progress !== undefined

  if (failedAlbumId) {
    return (
      <Modal title="New album" onClose={onClose}>
        <p className="whitespace-pre-line text-sm text-red-400">{error}</p>
        <div className="flex justify-end gap-2 pt-4">
          <Button onClick={onClose}>Close</Button>
          <Button variant="primary" onClick={() => { navigate(`/albums/${failedAlbumId}`); onClose() }}>Go to album</Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="New album" onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-3">
        {isFsSupported() && (
          <Field label="Folder (optional)" hint="Each subfolder with photos becomes a set in this album.">
            <div className="flex items-center gap-2">
              <Button onClick={choose} disabled={busy}>{folder ? 'Change…' : 'Choose folder…'}</Button>
              <span className="min-w-0 flex-1 truncate text-sm text-neutral-400">{folder?.name ?? 'No folder — create an empty album'}</span>
              {folder && <Button onClick={clearFolder} disabled={busy}>Clear</Button>}
            </div>
          </Field>
        )}
        {folder && (
          <Field label="Path" hint="Full path of this folder, for reference. Each set’s path is this plus its subfolder name.">
            <TextInput required value={path} onChange={(e) => setPath(e.target.value)} placeholder="D:\Photos\2026\Wedding" />
          </Field>
        )}
        <Field label="Album name">
          <SuggestedNameInput
            autoFocus
            value={name}
            capitalize={capitalize}
            onToggle={toggleCase}
            onChange={(v) => {
              setName(v)
              setNameEdited(v !== '')
            }}
          />
        </Field>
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

        {subfolders && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-300">
                Sets to create <span className="text-neutral-500">({selected.length} of {subfolders.length})</span>
              </span>
              {subfolders.length > 0 && (
                <span className="flex gap-2 text-xs">
                  <button type="button" className="text-sky-400 hover:underline" onClick={() => setAll(true)} disabled={busy}>All</button>
                  <button type="button" className="text-sky-400 hover:underline" onClick={() => setAll(false)} disabled={busy}>None</button>
                </span>
              )}
            </div>
            {subfolders.length === 0 ? (
              <p className="text-sm text-amber-400">This folder has no subfolders. The album will be created empty.</p>
            ) : (
              <ul className="max-h-56 divide-y divide-neutral-800 overflow-y-auto rounded-md border border-neutral-800">
                {subfolders.map((r, i) => (
                  <li key={r.handle.name}>
                    <label className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm hover:bg-neutral-800/60">
                      <input type="checkbox" className="accent-sky-500" checked={r.selected} disabled={busy} onChange={() => toggleRow(i)} />
                      <span className="min-w-0 flex-1 truncate">{suggestName(r.handle.name, capitalize)}</span>
                      <span className={`shrink-0 text-xs ${r.imageCount ? 'text-neutral-400' : 'text-amber-500'}`}>
                        {r.imageCount ? plural(r.imageCount, 'photo') : 'no photos'}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-neutral-500">
              Only photos directly inside each subfolder are included; deeper folders and photos in the top folder are ignored.
            </p>
          </div>
        )}

        <ErrorText>{error}</ErrorText>
        {progress && <p className="text-sm text-sky-400">{progress}</p>}
        <Actions
          busy={busy}
          label={selected.length ? `Create album + ${plural(selected.length, 'set')}` : 'Create album'}
          onCancel={onClose}
        />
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
          <SuggestedNameInput
            value={name}
            capitalize={capitalize}
            onToggle={toggleCase}
            onChange={(v) => {
              setName(v)
              setNameEdited(v !== '')
            }}
          />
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
