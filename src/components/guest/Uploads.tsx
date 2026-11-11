import { useEffect, useState } from 'react'
import { copy } from '../../copy'
import {
  cancelUpload,
  retryUpload,
  subscribeToProgress,
  type QueueState,
  type QueuedUpload,
  type UploadProgress,
} from '../../lib/upload-queue'
import { Sheet } from '../Sheet'
import { IconMic } from '../icons'

function useUploadProgress(): UploadProgress | null {
  const [progress, setProgress] = useState<UploadProgress | null>(null)
  useEffect(() => subscribeToProgress(setProgress), [])
  return progress
}

function share(progress: UploadProgress): number {
  return progress.total > 0 ? Math.min(1, progress.sent / progress.total) : 0
}

interface ButtonProps {
  note: string
  onOpen: () => void
}

/** The line above the bar that says how the uploads are doing, made into the
 *  way in to them. The edge fills with the one going up right now. */
export function UploadsButton({ note, onOpen }: ButtonProps) {
  const progress = useUploadProgress()

  return (
    <button
      onClick={onOpen}
      className="relative mx-auto flex items-center gap-2 overflow-hidden rounded-full bg-burgundy-soft py-1.5 pl-3.5 pr-3 text-xs"
    >
      <span className="text-airmail">{note}</span>
      <span className="text-cream underline underline-offset-2">{copy.upload.showUploads}</span>
      {progress && (
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 bg-cream transition-[width] duration-200"
          style={{ width: `${share(progress) * 100}%` }}
        />
      )}
    </button>
  )
}

interface SheetProps {
  queue: QueueState
  onClose: () => void
}

export function UploadsSheet({ queue, onClose }: SheetProps) {
  const progress = useUploadProgress()

  return (
    <Sheet title={copy.upload.uploadsTitle} onClose={onClose}>
      {queue.stalled && queue.pending > 0 && (
        <p className="pb-3 text-sm text-airmail-dim">{copy.upload.waitingForSignal}</p>
      )}

      {queue.uploads.length === 0 ? (
        <p className="py-6 text-center text-airmail">{copy.upload.allUp}</p>
      ) : (
        <ul className="-mx-5 max-h-[60dvh] divide-y divide-airmail/10 overflow-y-auto px-5">
          {queue.uploads.map((upload) => (
            <UploadRow
              key={upload.id}
              upload={upload}
              progress={progress?.id === upload.id ? progress : null}
            />
          ))}
        </ul>
      )}
    </Sheet>
  )
}

function UploadRow({ upload, progress }: { upload: QueuedUpload; progress: UploadProgress | null }) {
  const status =
    (progress && (upload.inAlbum ? copy.upload.finishing : copy.upload.sending)) ||
    (upload.failed && copy.upload.gaveUp) ||
    (upload.retrying && copy.upload.retrying) ||
    copy.upload.inLine

  return (
    <li className="flex items-center gap-3 py-3">
      <Thumbnail upload={upload} />

      <div className="min-w-0 flex-1">
        <p className={`text-sm ${upload.failed ? 'text-kraft' : 'text-cream'}`}>{status}</p>
        {progress && (
          <>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(share(progress) * 100)}
              className="mt-2 h-1 overflow-hidden rounded-full bg-airmail/20"
            >
              <div
                className="h-full rounded-full bg-cream transition-[width] duration-200"
                style={{ width: `${share(progress) * 100}%` }}
              />
            </div>
            <p className="stamped mt-1.5 text-[0.65rem] text-airmail-dim">
              {copy.upload.sent(progress.sent, progress.total)}
            </p>
          </>
        )}
      </div>

      {upload.failed && (
        <button
          onClick={() => void retryUpload(upload.id)}
          className="shrink-0 rounded-full bg-cream px-3 py-2 text-xs text-burgundy"
        >
          {copy.upload.retry}
        </button>
      )}
      <button
        onClick={() => void cancelUpload(upload.id)}
        className="shrink-0 rounded-full border border-airmail/40 px-3 py-2 text-xs text-airmail"
      >
        {copy.upload.cancel}
      </button>
    </li>
  )
}

/** The queue reads its items back from IndexedDB on every change, so the blob
 *  is a new object each time; the address is remade with it and let go after. */
function Thumbnail({ upload }: { upload: QueuedUpload }) {
  const [address, setAddress] = useState<string | null>(null)

  useEffect(() => {
    if (upload.kind === 'audio') return
    const made = URL.createObjectURL(upload.media)
    setAddress(made)
    return () => URL.revokeObjectURL(made)
  }, [upload.kind, upload.media])

  const frame = 'size-12 shrink-0 overflow-hidden rounded-md bg-burgundy-soft'

  if (upload.kind === 'audio') {
    return (
      <div className={`${frame} grid place-items-center text-airmail`}>
        <IconMic className="size-5" />
      </div>
    )
  }

  if (upload.kind === 'video') {
    return (
      <div className={frame}>
        {address && <video src={address} muted playsInline preload="metadata" className="size-full object-cover" />}
      </div>
    )
  }

  return (
    <div className={frame}>
      {address && <img src={address} alt="" className="size-full object-cover" />}
    </div>
  )
}
