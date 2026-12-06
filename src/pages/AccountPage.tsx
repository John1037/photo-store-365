import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CASCADE_OPTIONS, saveUserSettings, useUserSettings, userSettingsKey, type Cascade, type UserSettings } from '../lib/settings'
import { Crumbs, ErrorText, PageHeader } from '../components/ui'

function CascadeGroup({
  title,
  description,
  options,
  value,
  disabled,
  onChange,
}: {
  title: string
  description: string
  options: { value: Cascade; label: string }[]
  value: Cascade
  disabled: boolean
  onChange: (v: Cascade) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-medium">{title}</legend>
      <p className="text-sm text-neutral-400">{description}</p>
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 hover:bg-neutral-800/60">
          <input
            type="radio"
            className="mt-1 accent-sky-500"
            checked={value === o.value}
            disabled={disabled}
            onChange={() => onChange(o.value)}
          />
          <span className="text-sm">
            {o.label}
            {o.value === 'uncustomized' && <span className="ml-1 text-neutral-500">(default)</span>}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

export default function AccountPage() {
  const qc = useQueryClient()
  const { data, isLoading, error } = useUserSettings()
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [saveError, setSaveError] = useState('')

  async function update(patch: Partial<UserSettings>) {
    setSaving(true)
    setSaveError('')
    setStatus('')
    qc.setQueryData(userSettingsKey, { ...data!, ...patch })
    try {
      await saveUserSettings(patch)
      setStatus('Saved')
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e))
    } finally {
      await qc.invalidateQueries({ queryKey: userSettingsKey })
      setSaving(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <Crumbs items={[{ label: 'Projects', to: '/' }, { label: 'Account Settings' }]} />
      <PageHeader title="Account Settings" description="Global settings for your account." />

      {isLoading && <p className="text-neutral-400">Loading…</p>}
      <ErrorText>{error?.message}</ErrorText>

      {data && (
        <section className="space-y-6 rounded-xl border border-neutral-800 bg-neutral-900 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Setting inheritance</h2>
            <span className="text-sm text-emerald-400">{saving ? 'Saving…' : status}</span>
          </div>
          <CascadeGroup
            title="When project settings change"
            description="Choose whether a change to a project's settings also applies to its albums."
            options={CASCADE_OPTIONS.project}
            value={data.project_cascade}
            disabled={saving}
            onChange={(v) => update({ project_cascade: v })}
          />
          <CascadeGroup
            title="When album settings change"
            description="Choose whether a change to an album's settings also applies to its sets. This also applies when an album receives a change from its project."
            options={CASCADE_OPTIONS.album}
            value={data.album_cascade}
            disabled={saving}
            onChange={(v) => update({ album_cascade: v })}
          />
          <p className="text-xs text-neutral-500">
            An album or set has custom settings once its settings are changed directly, rather than inherited from above.
          </p>
          <ErrorText>{saveError}</ErrorText>
        </section>
      )}
    </div>
  )
}
