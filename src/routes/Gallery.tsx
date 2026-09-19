import { useEffect, useRef, useState } from 'react'
import { event } from '../../event.config'
import { copy } from '../copy'
import type { Session } from '../lib/session'
import { useGuestNames, useLivePhotos } from '../lib/photos'
import { enqueue, subscribeToQueue, type QueueState } from '../lib/upload-queue'
import { mediaUrl } from '../lib/media'
import { Flash, useFlash } from '../components/Flash'
import { Wordmark } from '../components/Wordmark'
import { PhotoViewer } from '../components/PhotoViewer'
import type { Photo } from '../lib/database.types'

export function Gallery({ session }: { session: Session }) {
  const { photos, loading } = useLivePhotos()
  const names = useGuestNames()
  const [queue, setQueue] = useState<QueueState>({ pending: 0, stalled: false })
  const [viewing, setViewing] = useState<Photo | null>(null)
  const [flashing, fireFlash] = useFlash()

  const cameraInput = useRef<HTMLInputElement>(null)
  const rollInput = useRef<HTMLInputElement>(null)

  useEffect(() => subscribeToQueue(setQueue), [])

  async function accept(files: FileList | null) {
    if (!files?.length) return
    fireFlash()
    await enqueue([...files])
  }

  return (
    <div className="min-h-dvh pb-40">
      <Flash firing={flashing} />

      <header className="sticky top-0 z-10 flex items-baseline justify-between
                         bg-wine/90 px-5 py-4 backdrop-blur">
        <Wordmark className="text-2xl text-blush" />
        <span className="text-sm text-toile-dim">{event.dateLabel}</span>
      </header>

      {loading && <p className="px-5 py-16 text-center text-toile-dim">{copy.gallery.loading}</p>}

      {!loading && photos.length === 0 && (
        <p className="px-5 py-16 text-center text-toile-dim">{copy.gallery.empty}</p>
      )}

      <div className="columns-2 gap-2 px-2 sm:columns-3 lg:columns-4">
        {photos.map((photo) => (
          <button
            key={photo.id}
            onClick={() => setViewing(photo)}
            className="mb-2 block w-full overflow-hidden rounded-md bg-cellar-soft"
          >
            <img
              src={mediaUrl(photo.web_key)}
              width={photo.width}
              height={photo.height}
              loading="lazy"
              alt={copy.gallery.by(names.get(photo.guest_id) ?? '')}
              className="w-full"
            />
          </button>
        ))}
      </div>

      {viewing && (
        <PhotoViewer
          photo={viewing}
          credit={names.get(viewing.guest_id) ?? ''}
          onClose={() => setViewing(null)}
        />
      )}

      <footer
        className="fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3
                   bg-gradient-to-t from-wine via-wine to-transparent px-5 pt-10"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        {queue.pending > 0 && (
          <p className="text-sm text-toile" aria-live="polite">
            {queue.stalled ? copy.upload.waitingForSignal : copy.upload.queued(queue.pending)}
          </p>
        )}

        <button
          onClick={() => cameraInput.current?.click()}
          className="w-full max-w-xs rounded-full bg-blush px-8 py-5 text-xl text-wine shadow-lg"
        >
          {copy.upload.capture}
        </button>

        <button
          onClick={() => rollInput.current?.click()}
          className="text-sm text-toile underline underline-offset-4"
        >
          {copy.upload.pick}
        </button>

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
      </footer>

      <p className="sr-only">{session.name}</p>
    </div>
  )
}
