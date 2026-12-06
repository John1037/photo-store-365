import { useState } from 'react'
import type { CoverRef } from '../lib/covers'
import { CARD_MIN_WIDTH, SET_LAYOUTS, type SetLayout } from '../lib/display'
import { CoverImage } from './Cards'
import { Button, ErrorText } from './ui'

export type HeroOption = { id: string; label: string; cover: CoverRef }

/**
 * Choose a hero from existing child heroes (no new framing). Options are drawn in
 * `layout`: the card shape used where this hero is displayed.
 */
export default function HeroPickerDialog({
  title,
  intro,
  options,
  currentId,
  autoCover,
  autoLabel,
  layout,
  layoutWhere,
  onChoose,
  onClose,
}: {
  title: string
  intro: string
  options: HeroOption[]
  currentId: string | null
  autoCover: CoverRef
  autoLabel: string
  layout: SetLayout
  layoutWhere: string
  onChoose: (id: string | null) => Promise<void>
  onClose: () => void
}) {
  const [busy, setBusy] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')
  const current = currentId && options.some((o) => o.id === currentId) ? currentId : null

  async function choose(id: string | null) {
    setBusy(id)
    setError('')
    try {
      await onChoose(id)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(undefined)
    }
  }

  const tile = (key: string | null, label: string, cover: CoverRef, sub?: string) => {
    const selected = current === key
    return (
      <button
        key={key ?? '__auto__'}
        type="button"
        disabled={busy !== undefined}
        onClick={() => choose(key)}
        className={`overflow-hidden rounded-xl border text-left transition disabled:opacity-60 ${
          selected ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-neutral-800 hover:border-neutral-500'
        }`}
      >
        <CoverImage cover={cover} layout={layout} />
        <div className="p-2">
          <div className="truncate text-sm font-medium">
            {selected && <span className="mr-1 text-amber-300">★</span>}
            {label}
          </div>
          {sub && <div className="truncate text-xs text-neutral-400">{sub}</div>}
          {busy === key && <div className="text-xs text-sky-400">Saving…</div>}
        </div>
      </button>
    )
  }

  const layoutLabel = SET_LAYOUTS.find((l) => l.value === layout)?.label

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onMouseDown={onClose}>
      <div
        className="flex max-h-full w-full max-w-4xl flex-col rounded-xl border border-neutral-800 bg-neutral-900"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="border-b border-neutral-800 px-4 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-neutral-400">{intro}</p>
          <p className="mt-1 text-xs text-neutral-500">
            Shown as {layoutWhere} uses them: {layoutLabel}.
          </p>
        </div>
        <div className="overflow-y-auto p-4">
          {options.length === 0 ? (
            <p className="text-sm text-neutral-400">Nothing has a hero image yet.</p>
          ) : (
            <div
              className="grid items-start gap-3"
              style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_WIDTH[layout] - 40}px, 1fr))` }}
            >
              {tile(null, 'Automatic', autoCover, autoLabel)}
              {options.map((o) => tile(o.id, o.label, o.cover))}
            </div>
          )}
          <ErrorText>{error}</ErrorText>
        </div>
        <div className="flex justify-end border-t border-neutral-800 px-4 py-3">
          <Button onClick={onClose} disabled={busy !== undefined}>Close</Button>
        </div>
      </div>
    </div>
  )
}
