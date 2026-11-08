import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { copy } from '../copy'
import { mediaUrl } from '../lib/media'
import { editOwnPhoto, takeOwnPhotoDown } from '../lib/photos'
import type { Hearts } from '../lib/likes'
import { Sheet } from './Sheet'
import { IconClose, IconHeart, IconTrash, IconWrite } from './icons'
import type { Challenge, Photo } from '../lib/database.types'

/** Slides this far from the one on screen keep their media mounted, so a swipe
 *  lands on a picture that is already there instead of a blank frame. */
const MOUNTED_NEIGHBOURS = 2

const DOUBLE_TAP_MS = 300

interface Props {
  photos: Photo[]
  startIndex: number
  names: Map<string, string>
  challenges: Challenge[]
  hearts: Hearts
  guestId: string
  onClose: () => void
}

export function PhotoViewer({
  photos,
  startIndex,
  names,
  challenges,
  hearts,
  guestId,
  onClose,
}: Props) {
  const track = useRef<HTMLDivElement>(null)
  const lastTap = useRef(0)
  const [index, setIndex] = useState(startIndex)
  const [captioning, setCaptioning] = useState(false)
  const [draft, setDraft] = useState('')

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

  const current = photos[index]
  const liked = current ? hearts.mine.has(current.id) : false
  const count = current?.like_count ?? 0
  const owned = current?.guest_id === guestId
  const consigna = challenges.find((challenge) => challenge.id === current?.challenge_id)

  function love(on: boolean) {
    if (current) void hearts.set(current.id, on)
  }

  /** Two taps on the picture love it, the way they do everywhere else. A tap
   *  on the letterbox around it, or on the cross, is what closes. */
  function tapped() {
    const now = Date.now()
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0
      love(true)
      return
    }
    lastTap.current = now
  }

  async function saveCaption() {
    if (!current) return
    await editOwnPhoto(current.id, { caption: draft.trim() || null })
    setCaptioning(false)
  }

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-burgundy-deep">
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
                className="max-h-[72dvh] max-w-full"
              />
            ) : (
              <img
                src={mediaUrl(photo.original_key ?? photo.web_key)}
                alt={copy.gallery.by(names.get(photo.guest_id) ?? '')}
                onClick={(picture) => {
                  picture.stopPropagation()
                  tapped()
                }}
                className="max-h-[72dvh] max-w-full object-contain"
              />
            )}
          </div>
        ))}
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 flex items-center justify-between px-4"
        style={{ top: 'calc(0.5rem + env(safe-area-inset-top))' }}
      >
        <p className="stamped text-xs text-cream/70">
          {copy.gallery.position(index + 1, photos.length)}
        </p>
        <button
          onClick={onClose}
          aria-label={copy.gallery.close}
          className="pointer-events-auto p-3 text-cream/80"
        >
          <IconClose className="size-7" />
        </button>
      </div>

      {current && (
        <div
          className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5"
          style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
        >
          <div className="min-w-0 flex-1">
            {consigna && (
              <p className="postal-label text-[0.55rem] text-kraft">
                {consigna.title ?? consigna.prompt}
              </p>
            )}
            <p className="mt-1 text-airmail">{copy.gallery.by(names.get(current.guest_id) ?? '')}</p>
            {current.caption && (
              <p className="mt-1 text-cream/90">{current.caption}</p>
            )}

            {owned && (
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => {
                    setDraft(current.caption ?? '')
                    setCaptioning(true)
                  }}
                  aria-label={copy.photo.caption}
                  className="grid size-11 place-items-center rounded-full border border-airmail/40 text-airmail"
                >
                  <IconWrite className="size-5" />
                </button>
                <button
                  onClick={() => void takeOwnPhotoDown(current.id).then(onClose)}
                  aria-label={copy.photo.remove}
                  className="grid size-11 place-items-center rounded-full border border-kraft/60 text-kraft"
                >
                  <IconTrash className="size-5" />
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => love(!liked)}
            aria-pressed={liked}
            aria-label={liked ? copy.photo.liked : copy.photo.like}
            className={`flex shrink-0 flex-col items-center gap-1 p-2 ${
              liked ? 'text-cream' : 'text-airmail'
            }`}
          >
            <IconHeart className="size-8" filled={liked} />
            {count > 0 && <span className="stamped text-xs">{count}</span>}
          </button>
        </div>
      )}

      {captioning && (
        <Sheet title={copy.photo.caption} onClose={() => setCaptioning(false)}>
          <textarea
            value={draft}
            onChange={(typed) => setDraft(typed.target.value)}
            placeholder={copy.photo.captionPlaceholder}
            maxLength={280}
            rows={3}
            autoFocus
            className="w-full resize-none rounded-lg border border-airmail/30 bg-burgundy px-4 py-3
                       text-cream placeholder:text-airmail-dim focus:border-airmail"
          />
          <button
            onClick={() => void saveCaption()}
            className="postal-label mt-3 w-full rounded-lg bg-cream py-4 text-sm text-burgundy"
          >
            {copy.photo.save}
          </button>
        </Sheet>
      )}
    </div>
  )
}
