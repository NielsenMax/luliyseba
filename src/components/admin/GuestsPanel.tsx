import { copy } from '../../copy'
import { setGuestBlocked, trashGuestPhotos } from '../../lib/admin'
import { useGuestPhotoCounts } from '../../lib/stats'
import { IconBlock, IconRestore, IconTrash } from '../icons'
import type { Guest } from '../../lib/database.types'

export function GuestsPanel({ guests }: { guests: Guest[] }) {
  const counts = useGuestPhotoCounts()
  const ranked = [...guests].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))

  return (
    <ul className="divide-y divide-airmail/15 px-4">
      {ranked.map((guest) => (
        <li key={guest.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className={`truncate ${guest.blocked ? 'text-cream/40 line-through' : 'text-cream'}`}>
              {guest.display_name}
            </p>
            <p className="stamped text-xs text-airmail-dim">
              {copy.gallery.count(counts.get(guest.id) ?? 0)}
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            <button
              onClick={() => void setGuestBlocked(guest.id, !guest.blocked)}
              aria-label={guest.blocked ? copy.admin.unblock : copy.admin.block}
              className={`grid size-12 place-items-center rounded-full border ${
                guest.blocked ? 'border-cream bg-cream text-burgundy' : 'border-airmail/40 text-cream'
              }`}
            >
              {guest.blocked ? <IconRestore /> : <IconBlock />}
            </button>

            {!guest.blocked && (
              <button
                onClick={() =>
                  void setGuestBlocked(guest.id, true).then(() => trashGuestPhotos(guest.id))
                }
                aria-label={copy.admin.blockAndDelete}
                className="grid size-12 place-items-center rounded-full border border-kraft/60 text-kraft"
              >
                <IconTrash />
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
