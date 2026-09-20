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
  const gigabytes = live.reduce((total, photo) => total + photo.bytes, 0) / 1e9

  const stats = [
    { label: copy.admin.stats.photos, value: String(live.length) },
    { label: copy.admin.stats.guests, value: String(guests.length) },
    {
      label: copy.admin.stats.perMinute,
      value: (recent.length / (RECENT_WINDOW_MS / 60000)).toFixed(1),
    },
    { label: copy.admin.stats.storage, value: `${gigabytes.toFixed(2)} GB` },
  ]

  return (
    <div className="px-4">
      <dl className="grid grid-cols-2 gap-x-6">
        {stats.map(({ label, value }) => (
          <div key={label} className="border-b border-toile/15 py-5">
            <dd className="prose-display text-4xl tabular-nums text-paper">{value}</dd>
            <dt className="mt-1 text-sm text-toile-dim">{label}</dt>
          </div>
        ))}
      </dl>

      <p className="mt-8 text-sm text-toile-dim">
        Para bajar todo en calidad original, corré <code>npm run download-all</code> desde la
        computadora.
      </p>
    </div>
  )
}
