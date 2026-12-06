// Local folder access via the File System Access API (Chrome / Edge).
// Browsers never expose real paths, so a set's folder is a *handle* that we
// persist in IndexedDB on this device. The path text in Supabase is a label.
import { createStore, del, get, set } from 'idb-keyval'
import { naturalCompare } from './util'

type PermMode = { mode?: 'read' | 'readwrite' }

declare global {
  interface Window {
    showDirectoryPicker(options?: { id?: string; mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>
  }
  interface FileSystemHandle {
    queryPermission(descriptor?: PermMode): Promise<PermissionState>
    requestPermission(descriptor?: PermMode): Promise<PermissionState>
  }
}

const handleStore = createStore('ps365-handles', 'handles')

// Basic web-decodable formats only for now. HEIC / RAW need extra decoders.
export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp']

export function isImageName(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return IMAGE_EXTENSIONS.includes(ext)
}

export function isFsSupported() {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

export function pickFolder() {
  return window.showDirectoryPicker({ id: 'ps365-set', mode: 'read' })
}

export const saveSetHandle = (setId: string, handle: FileSystemDirectoryHandle) => set(setId, handle, handleStore)
export const loadSetHandle = (setId: string) => get<FileSystemDirectoryHandle>(setId, handleStore)
export const removeSetHandle = (setId: string) => del(setId, handleStore)

export async function hasPermission(handle: FileSystemDirectoryHandle) {
  return (await handle.queryPermission({ mode: 'read' })) === 'granted'
}

/** Must be called from a user gesture (click). */
export async function requestPermission(handle: FileSystemDirectoryHandle) {
  return (await handle.requestPermission({ mode: 'read' })) === 'granted'
}

/** Top-level image files only (no nesting yet), naturally sorted by name. */
export async function listImageFiles(dir: FileSystemDirectoryHandle) {
  const files: FileSystemFileHandle[] = []
  for await (const entry of dir.values()) {
    if (entry.kind === 'file' && isImageName(entry.name)) files.push(entry as FileSystemFileHandle)
  }
  return files.sort((a, b) => naturalCompare(a.name, b.name))
}

/** Immediate subfolders, naturally sorted by name. */
export async function listSubfolders(dir: FileSystemDirectoryHandle) {
  const dirs: FileSystemDirectoryHandle[] = []
  for await (const entry of dir.values()) {
    if (entry.kind === 'directory') dirs.push(entry as FileSystemDirectoryHandle)
  }
  return dirs.sort((a, b) => naturalCompare(a.name, b.name))
}

/** Join a display path with a child name, using the path's own separator. */
export function joinPathLabel(parent: string, child: string) {
  const p = parent.trim().replace(/[\\/]+$/, '')
  if (!p) return child
  const sep = p.includes('/') && !p.includes('\\') ? '/' : '\\'
  return `${p}${sep}${child}`
}

export async function getPhotoFile(dir: FileSystemDirectoryHandle, relativePath: string) {
  const handle = await dir.getFileHandle(relativePath)
  return handle.getFile()
}
