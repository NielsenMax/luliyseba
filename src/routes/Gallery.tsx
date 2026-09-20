import { useEffect, useRef, useState } from 'react'
import { copy } from '../copy'
import type { Session } from '../lib/session'
import { useGuestNames, useLivePhotos } from '../lib/photos'
import { enqueue, subscribeToQueue, type QueueState } from '../lib/upload-queue'
import { mediaUrl } from '../lib/media'
import { Flash, useFlash } from '../components/Flash'
import { Wordmark } from '../components/Wordmark'
import { PhotoViewer } from '../components/PhotoViewer'
import { IconLibrary } from '../components/icons'
import type { Photo } from '../lib/database.types'

export function Gallery({ session }: { session: Session }) {
  const { photos, loading } = useLivePhotos()
  const names = useGuestNames()
  const [queue, setQueue] = useState<QueueState>({ pending: 0, stalled: false })
  const [viewing, setViewing] = useState<{ photos: Photo[]; index: number } | null>(null)
  const [onlyMine, setOnlyMine] = useState(false)
  const [flashing, fireFlash] = useFlash()

  const cameraInput = useRef<HTMLInputElement>(null)
  const rollInput = useRef<HTMLInputElement>(null)

  useEffect(() => subscribeToQueue(setQueue), [])

  const shown = onlyMine ? photos.filter((photo) => photo.guest_id === session.guestId) : photos
  const initial = session.name.trim().charAt(0).toUpperCase() || '?'

  async function accept(files: FileList | null) {
    if (!files?.length) return
    fireFlash()
    await enqueue([...files])
  }

  return (
    <div className="min-h-dvh">
      <Flash firing={flashing} />

      <header
        className="sticky top-0 z-10 flex items-center justify-between gap-4
                   bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <Wordmark className="text-xl text-cream" />
        <p className="stamped text-xs text-airmail">
          {onlyMine ? copy.gallery.countMine(shown.length) : copy.gallery.count(shown.length)}
        </p>
      </header>

      <main style={{ paddingBottom: 'calc(11rem + env(safe-area-inset-bottom))' }}>
        {loading ? (
          <Empty>{copy.gallery.loading}</Empty>
        ) : shown.length === 0 ? (
          <Empty>{onlyMine ? copy.gallery.emptyMine : copy.gallery.empty}</Empty>
        ) : (
          <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((photo, position) => (
              <button
                key={photo.id}
                onClick={() => setViewing({ photos: shown, index: position })}
                className="tile overflow-hidden bg-burgundy-soft"
              >
                <img
                  src={mediaUrl(photo.web_key)}
                  loading="lazy"
                  alt={copy.gallery.by(names.get(photo.guest_id) ?? '')}
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </main>

      {viewing && (
        <PhotoViewer
          photos={viewing.photos}
          startIndex={viewing.index}
          names={names}
          onClose={() => setViewing(null)}
        />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-20">
        <div className="h-14 bg-gradient-to-t from-burgundy to-transparent" />

        <div
          className="bg-burgundy px-6 pt-1"
          style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        >
          {queue.pending > 0 && (
            <p aria-live="polite" className="pb-2 text-center text-sm text-airmail-dim">
              {queue.stalled ? copy.upload.waitingForSignal : copy.upload.queued(queue.pending)}
            </p>
          )}

          <div className="grid grid-cols-3 items-center">
            <button
              onClick={() => rollInput.current?.click()}
              aria-label={copy.upload.pickHint}
              className="flex flex-col items-center gap-1 justify-self-start px-3 py-1 text-airmail"
            >
              <IconLibrary className="size-7" />
              <span className="postal-label text-[0.65rem]">{copy.upload.pick}</span>
            </button>

            <button
              onClick={() => cameraInput.current?.click()}
              aria-label={copy.upload.capture}
              className="shutter justify-self-center"
            >
              {queue.pending > 0 && !queue.stalled && <span className="shutter-ring" aria-hidden />}
            </button>

            <button
              onClick={() => setOnlyMine((on) => !on)}
              aria-pressed={onlyMine}
              aria-label={copy.gallery.mineHint}
              className="flex flex-col items-center gap-1 justify-self-end px-3 py-1"
            >
              <span
                className={`grid size-7 place-items-center rounded-full border text-sm ${
                  onlyMine ? 'border-cream bg-cream text-burgundy' : 'border-airmail/50 text-airmail'
                }`}
              >
                {initial}
              </span>
              <span
                className={`postal-label text-[0.65rem] ${
                  onlyMine ? 'text-cream' : 'text-airmail'
                }`}
              >
                {copy.gallery.mine}
              </span>
            </button>
          </div>
        </div>

        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => void accept(e.target.files)}
        />
        <input
          ref={rollInput}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={(e) => void accept(e.target.files)}
        />
      </nav>
    </div>
  )
}

function Empty({ children }: { children: string }) {
  return (
    <p className="mx-auto max-w-[24ch] px-6 py-24 text-center text-xl text-airmail-dim">
      {children}
    </p>
  )
}
