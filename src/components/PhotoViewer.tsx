import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { copy } from '../copy'
import { mediaUrl } from '../lib/media'
import { IconClose } from './icons'
import type { Photo } from '../lib/database.types'

/** Slides this far from the one on screen keep their media mounted, so a swipe
 *  lands on a picture that is already there instead of a blank frame. */
const MOUNTED_NEIGHBOURS = 2

interface Props {
  photos: Photo[]
  startIndex: number
  names: Map<string, string>
  onClose: () => void
}

export function PhotoViewer({ photos, startIndex, names, onClose }: Props) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(startIndex)

  useLayoutEffect(() => {
    const strip = track.current
    if (strip) strip.scrollLeft = startIndex * strip.clientWidth
  }, [startIndex])

  useEffect(() => {
    function onKey(pressed: KeyboardEvent) {
      if (pressed.key === 'Escape') return onClose()
      if (pressed.key === 'ArrowRight') return step(1)
      if (pressed.key === 'ArrowLeft') return step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** Arrow keys move the index themselves rather than waiting for the scroll
   *  they trigger: a programmatic scroll does not always report back, and the
   *  press already knows where it is going. Swipes come through settle(). */
  function step(delta: number) {
    const strip = track.current
    if (!strip) return
    const target = Math.min(photos.length - 1, Math.max(0, index + delta))
    setIndex(target)
    strip.scrollLeft = target * strip.clientWidth
  }

  function settle() {
    const strip = track.current
    if (!strip) return
    const landed = Math.round(strip.scrollLeft / strip.clientWidth)
    if (landed !== index) setIndex(landed)
  }

  const credit = names.get(photos[index]?.guest_id ?? '') ?? ''

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-wine-deep">
      <div
        ref={track}
        onScroll={settle}
        className="swipe-track flex h-full snap-x snap-mandatory overflow-x-auto"
      >
        {photos.map((photo, slide) => (
          <div
            key={photo.id}
            onClick={onClose}
            className="flex h-full w-full shrink-0 snap-center items-center justify-center"
          >
            {Math.abs(slide - index) > MOUNTED_NEIGHBOURS ? null : photo.kind === 'video' ? (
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
                alt={copy.gallery.by(names.get(photo.guest_id) ?? '')}
                onClick={(picture) => picture.stopPropagation()}
                className="max-h-[80dvh] max-w-full object-contain"
              />
            )}
          </div>
        ))}
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 flex items-center justify-between px-4"
        style={{ top: 'calc(0.5rem + env(safe-area-inset-top))' }}
      >
        <p className="text-sm text-paper/60 tabular-nums">
          {copy.gallery.position(index + 1, photos.length)}
        </p>
        <button
          onClick={onClose}
          aria-label={copy.gallery.close}
          className="pointer-events-auto p-3 text-paper/80"
        >
          <IconClose className="size-7" />
        </button>
      </div>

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
