import { useCallback, useEffect, useState } from 'react'
import {
  hasPermission,
  isFsSupported,
  loadSetHandle,
  pickFolder,
  requestPermission,
  saveSetHandle,
} from './folders'
import { getCachedThumb, thumbForFile, thumbKey } from './thumbnails'
import type { CoverPhoto } from './api'

export type FolderStatus = 'loading' | 'unsupported' | 'none' | 'prompt' | 'granted'

/** Access state of a set's local folder on this device. */
export function useSetFolder(setId: string) {
  const [state, setState] = useState<{ status: FolderStatus; handle?: FileSystemDirectoryHandle }>({
    status: 'loading',
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!isFsSupported()) return setState({ status: 'unsupported' })
      const handle = await loadSetHandle(setId)
      if (cancelled) return
      if (!handle) return setState({ status: 'none' })
      const ok = await hasPermission(handle)
      if (!cancelled) setState({ status: ok ? 'granted' : 'prompt', handle })
    })()
    return () => {
      cancelled = true
    }
  }, [setId])

  /** Re-grant access to the remembered folder. Call from a click. */
  const connect = useCallback(async () => {
    if (!state.handle) return undefined
    const ok = await requestPermission(state.handle)
    setState({ status: ok ? 'granted' : 'prompt', handle: state.handle })
    return ok ? state.handle : undefined
  }, [state.handle])

  /** Pick a (new) folder for this set on this device. Call from a click. */
  const locate = useCallback(async () => {
    const handle = await pickFolder()
    await saveSetHandle(setId, handle)
    setState({ status: 'granted', handle })
    return handle
  }, [setId])

  return { ...state, connect, locate }
}

/** Object URL for a photo's thumbnail: cache first, else generate if the folder is accessible. */
export function useThumbUrl(setId: string, photo: CoverPhoto | null, dir?: FileSystemDirectoryHandle) {
  const [url, setUrl] = useState<string>()
  const path = photo?.relative_path
  const size = photo?.file_size ?? null
  const modified = photo?.file_modified_at ?? null

  useEffect(() => {
    if (!path) return
    let cancelled = false
    let objectUrl: string | undefined
    ;(async () => {
      const key = thumbKey(setId, path, size, modified ? Date.parse(modified) : null)
      let thumb = await getCachedThumb(key)
      if (!thumb) {
        let folder = dir
        if (!folder) {
          const h = await loadSetHandle(setId)
          if (h && (await hasPermission(h))) folder = h
        }
        if (folder) {
          try {
            const file = await (await folder.getFileHandle(path)).getFile()
            thumb = await thumbForFile(setId, path, file)
          } catch {
            // File gone or undecodable: show placeholder.
          }
        }
      }
      if (thumb && !cancelled) {
        objectUrl = URL.createObjectURL(thumb.blob)
        setUrl(objectUrl)
      }
    })()
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [setId, path, size, modified, dir])

  return path ? url : undefined
}
