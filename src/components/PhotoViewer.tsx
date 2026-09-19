import { copy } from '../copy'
import { mediaUrl } from '../lib/media'
import type { Photo } from '../lib/database.types'

interface Props {
  photo: Photo
  credit: string
  onClose: () => void
}

export function PhotoViewer({ photo, credit, onClose }: Props) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-wine-deep/97 p-4"
    >
      {photo.kind === 'video' ? (
        <video src={mediaUrl(photo.web_key)} controls playsInline className="max-h-[85dvh]" />
      ) : (
        <img
          src={mediaUrl(photo.original_key ?? photo.web_key)}
          alt={copy.gallery.by(credit)}
          className="max-h-[85dvh] max-w-full object-contain"
        />
      )}
      <p className="mt-4 text-sm text-toile">{copy.gallery.by(credit)}</p>
    </div>
  )
}
