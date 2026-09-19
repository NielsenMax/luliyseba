import { copy } from '../../copy'
import { setGuestBlocked, trashGuestPhotos } from '../../lib/admin'
import type { Guest, Photo } from '../../lib/database.types'

interface Props {
  guests: Guest[]
  photos: Photo[]
}

export function GuestsPanel({ guests, photos }: Props) {
  const counts = new Map<string, number>()
  for (const photo of photos) {
    if (photo.status === 'deleted') continue
    counts.set(photo.guest_id, (counts.get(photo.guest_id) ?? 0) + 1)
  }

  const ranked = [...guests].sort(
    (a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0),
  )

  return (
    <ul className="divide-y divide-toile/15 px-4 pb-24">
      {ranked.map((guest) => (
        <li key={guest.id} className="flex items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p className={`truncate ${guest.blocked ? 'text-paper/40 line-through' : 'text-paper'}`}>
              {guest.display_name}
            </p>
            <p className="text-sm text-toile-dim">{counts.get(guest.id) ?? 0} fotos</p>
          </div>

          <div className="flex shrink-0 gap-2">
            <button
              onClick={() => void setGuestBlocked(guest.id, !guest.blocked)}
              className="rounded-full border border-toile/40 px-4 py-2 text-sm"
            >
              {guest.blocked ? copy.admin.unblock : copy.admin.block}
            </button>
            {!guest.blocked && (
              <button
                onClick={() =>
                  void setGuestBlocked(guest.id, true).then(() => trashGuestPhotos(guest.id))
                }
                className="rounded-full bg-blush px-4 py-2 text-sm text-wine"
              >
                {copy.admin.blockAndDelete}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
