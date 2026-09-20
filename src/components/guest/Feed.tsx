import { useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import type { Hearts } from '../../lib/likes'
import type { Photo } from '../../lib/database.types'
import { Wordmark } from '../Wordmark'
import { IconHeart, IconLibrary } from '../icons'

interface Props {
  photos: Photo[]
  names: Map<string, string>
  hearts: Hearts
  loading: boolean
  onOpen: (list: Photo[], index: number) => void
  onPick: () => void
}

export function Feed({ photos, names, hearts, loading, onOpen, onPick }: Props) {
  const [moment, setMoment] = useState<string | null>(null)

  // The host may never get around to naming a moment. The row of chips has to
  // disappear in that case, not sit there empty.
  const used = event.moments.filter((name) => photos.some((photo) => photo.moment === name))
  const shown = moment ? photos.filter((photo) => photo.moment === moment) : photos

  return (
    <>
      <header
        className="sticky top-0 z-10 bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-center justify-between gap-4">
          <Wordmark className="text-xl text-cream" />

          <div className="flex items-center gap-3">
            <p className="stamped text-xs text-airmail">{copy.gallery.count(shown.length)}</p>
            <button
              onClick={onPick}
              aria-label={copy.upload.pickHint}
              className="p-1 text-airmail"
            >
              <IconLibrary className="size-6" />
            </button>
          </div>
        </div>

        {used.length > 0 && (
          <div
            role="group"
            aria-label={copy.gallery.momentsHint}
            className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4"
          >
            <Chip label={copy.gallery.all} on={moment === null} onClick={() => setMoment(null)} />
            {used.map((name) => (
              <Chip
                key={name}
                label={name}
                on={moment === name}
                onClick={() => setMoment(name)}
              />
            ))}
          </div>
        )}
      </header>

      {loading ? (
        <Empty>{copy.gallery.loading}</Empty>
      ) : shown.length === 0 ? (
        <Empty>{moment ? copy.gallery.emptyMoment : copy.gallery.empty}</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((photo, position) => (
            <button
              key={photo.id}
              onClick={() => onOpen(shown, position)}
              className="tile relative overflow-hidden bg-burgundy-soft"
            >
              <img
                src={mediaUrl(photo.web_key)}
                loading="lazy"
                alt={copy.gallery.by(names.get(photo.guest_id) ?? '')}
                className="size-full object-cover"
              />
              {(hearts.counts.get(photo.id) ?? 0) > 0 && (
                <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-cream drop-shadow">
                  <IconHeart className="size-4" filled />
                  <span className="stamped text-[0.65rem]">{hearts.counts.get(photo.id)}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`postal-label shrink-0 rounded-full px-3.5 py-2 text-[0.6rem] ${
        on ? 'bg-cream text-burgundy' : 'bg-burgundy-soft text-airmail'
      }`}
    >
      {label}
    </button>
  )
}

export function Empty({ children }: { children: string }) {
  return (
    <p className="mx-auto max-w-[24ch] px-6 py-24 text-center text-xl text-airmail-dim">
      {children}
    </p>
  )
}
