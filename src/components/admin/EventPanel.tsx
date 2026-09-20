import { copy } from '../../copy'
import type { Guest, Photo } from '../../lib/database.types'

const RECENT_WINDOW_MS = 10 * 60 * 1000

interface Props {
  guests: Guest[]
  photos: Photo[]
}

export function EventPanel({ guests, photos }: Props) {
  const live = photos.filter((photo) => photo.status !== 'deleted')
  const since = Date.now() - RECENT_WINDOW_MS
  const recent = live.filter((photo) => Date.parse(photo.created_at) > since)
  const bytes = live.reduce((total, photo) => total + photo.bytes, 0)

  const stats = [
    { label: copy.admin.stats.photos, value: String(live.length) },
    { label: copy.admin.stats.guests, value: String(guests.length) },
    {
      label: copy.admin.stats.perMinute,
      value: (recent.length / (RECENT_WINDOW_MS / 60000)).toFixed(1),
    },
    { label: copy.admin.stats.storage, value: formatSize(bytes) },
  ]

  return (
    <div className="px-4">
      <dl className="grid grid-cols-2 gap-x-6">
        {stats.map(({ label, value }) => (
          <div key={label} className="border-b border-airmail/15 py-5">
            <dd className="text-4xl tabular-nums text-cream">{value}</dd>
            <dt className="postal-label mt-2 text-[0.65rem] text-airmail-dim">{label}</dt>
          </div>
        ))}
      </dl>

      <p className="mt-8 text-sm text-airmail-dim">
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
