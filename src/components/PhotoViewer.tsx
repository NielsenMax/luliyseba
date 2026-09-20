import { useEffect } from 'react'
import { copy } from '../copy'
import { mediaUrl } from '../lib/media'
import { IconClose } from './icons'
import type { Photo } from '../lib/database.types'

interface Props {
  photo: Photo
  credit: string
  onClose: () => void
}

export function PhotoViewer({ photo, credit, onClose }: Props) {
  useEffect(() => {
    function dismiss(pressed: KeyboardEvent) {
      if (pressed.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-wine-deep/97"
    >
      <button
        onClick={onClose}
        aria-label={copy.gallery.close}
        className="absolute right-3 z-10 p-4 text-paper/80"
        style={{ top: 'calc(0.5rem + env(safe-area-inset-top))' }}
      >
        <IconClose className="size-7" />
      </button>

      {photo.kind === 'video' ? (
        <video
          src={mediaUrl(photo.web_key)}
          controls
          playsInline
          onClick={(playback) => playback.stopPropagation()}
          className="max-h-[80dvh] max-w-full"
        />
      ) : (
        <img
          src={mediaUrl(photo.original_key ?? photo.web_key)}
          alt={copy.gallery.by(credit)}
          className="max-h-[80dvh] max-w-full object-contain"
        />
      )}

      {credit && (
        <p
          className="prose-display absolute inset-x-0 text-center text-toile"
          style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
        >
          {copy.gallery.by(credit)}
        </p>
      )}
    </div>
  )
}
