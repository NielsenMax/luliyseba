import { useState } from 'react'
import { copy } from '../../copy'
import { updateSettings } from '../../lib/admin'
import { forgetAllFaces } from '../../lib/faces'
import { IconButton } from './IconButton'
import { IconFaces, IconTrash } from '../icons'
import type { Guest, Message, Photo, Settings } from '../../lib/database.types'

const RECENT_WINDOW_MS = 10 * 60 * 1000

interface Props {
  guests: Guest[]
  photos: Photo[]
  messages: Message[]
  hearts: number
  settings: Settings | null
}

export function EventPanel({ guests, photos, messages, hearts, settings }: Props) {
  const [confirmingForget, setConfirmingForget] = useState(false)

  const live = photos.filter((photo) => photo.status !== 'deleted')
  const since = Date.now() - RECENT_WINDOW_MS
  const recent = live.filter((photo) => Date.parse(photo.created_at) > since)
  const bytes = live.reduce((total, photo) => total + photo.bytes, 0)
  const unprocessed = live.filter(
    (photo) => photo.kind === 'photo' && photo.status === 'visible' && !photo.faces_processed,
  ).length

  const stats = [
    { label: copy.admin.stats.photos, value: String(live.length) },
    { label: copy.admin.stats.guests, value: String(guests.length) },
    {
      label: copy.admin.stats.perMinute,
      value: (recent.length / (RECENT_WINDOW_MS / 60000)).toFixed(1),
    },
    { label: copy.admin.stats.storage, value: formatSize(bytes) },
    {
      label: copy.admin.stats.messages,
      value: String(messages.filter((message) => message.status !== 'deleted').length),
    },
    { label: copy.admin.stats.likes, value: String(hearts) },
  ]

  return (
    <div className="px-4 pb-10">
      <dl className="grid grid-cols-2 gap-x-6">
        {stats.map(({ label, value }) => (
          <div key={label} className="border-b border-airmail/15 py-5">
            <dd className="text-4xl tabular-nums text-cream">{value}</dd>
            <dt className="postal-label mt-2 text-[0.65rem] text-airmail-dim">{label}</dt>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <div className="flex flex-wrap gap-2">
          <IconButton
            icon={<IconFaces />}
            label={copy.admin.faces}
            tone={settings?.faces_enabled ? 'active' : 'plain'}
            onClick={() => void updateSettings({ faces_enabled: !settings?.faces_enabled })}
          />

          {settings?.faces_enabled && (
            <IconButton
              icon={<IconTrash />}
              label={copy.admin.facesForget}
              tone="danger"
              onClick={() => setConfirmingForget(true)}
            />
          )}
        </div>

        <p className="mt-3 text-sm text-airmail-dim">
          {settings?.faces_enabled
            ? unprocessed > 0
              ? copy.admin.facesPending(unprocessed)
              : copy.admin.facesDone
            : copy.admin.facesHelp}
        </p>

        {confirmingForget && (
          <div className="mt-4 rounded-2xl border border-kraft/40 p-4">
            <p className="text-sm text-cream/80">{copy.admin.facesForgetWarning}</p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => void forgetAllFaces().then(() => setConfirmingForget(false))}
                className="rounded-full bg-cream px-5 py-3 text-burgundy"
              >
                {copy.admin.emptyTrashConfirm}
              </button>
              <button
                onClick={() => setConfirmingForget(false)}
                className="rounded-full border border-airmail/40 px-5 py-3"
              >
                {copy.photo.cancel}
              </button>
            </div>
          </div>
        )}
      </section>

      <p className="mt-10 text-sm text-airmail-dim">
        Para bajar todo en calidad original, corré <code>npm run download-all</code> desde la
        computadora.
      </p>
    </div>
  )
}

/** An album spends most of the night under a gigabyte, and "0.00 GB" tells the
 *  host nothing about whether the party is filling the bucket. */
function formatSize(bytes: number): string {
  if (bytes < 1e6) return `${Math.round(bytes / 1e3)} KB`
  if (bytes < 1e9) return `${Math.round(bytes / 1e6)} MB`
  return `${(bytes / 1e9).toFixed(1)} GB`
}
