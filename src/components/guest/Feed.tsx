import { useEffect, useRef } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import type { Photo, Settings } from '../../lib/database.types'
import { Wordmark } from '../Wordmark'
import { IconHeart, IconLibrary } from '../icons'

interface Props {
  photos: Photo[]
  names: Map<string, string>
  settings: Settings | null
  loading: boolean
  moment: string | null
  onMoment: (moment: string | null) => void
  onOpen: (list: Photo[], index: number) => void
  onPick: () => void
  onMore: () => void
  exhausted: boolean
}

export function Feed({
  photos,
  names,
  settings,
  loading,
  moment,
  onMoment,
  onOpen,
  onPick,
  onMore,
  exhausted,
}: Props) {
  const sentinel = useSentinel(onMore, exhausted || loading, photos.length)

  // The host may never get around to naming a moment. The row of chips has to
  // disappear in that case, not sit there empty.
  const usingMoments =
    Boolean(settings?.current_moment) || photos.some((photo) => photo.moment)

  return (
    <>
      <header
        className="sticky top-0 z-10 bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-center justify-between gap-4">
          <Wordmark className="text-xl text-cream" />

          <div className="flex items-center gap-3">
            <p className="stamped text-xs text-airmail">
              {copy.gallery.count(photos.length)}
              {!exhausted && '+'}
            </p>
            <button onClick={onPick} aria-label={copy.upload.pickHint} className="p-1 text-airmail">
              <IconLibrary className="size-6" />
            </button>
          </div>
        </div>

        {usingMoments && (
          <div
            role="group"
            aria-label={copy.gallery.momentsHint}
            className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4"
          >
            <Chip label={copy.gallery.all} on={moment === null} onClick={() => onMoment(null)} />
            {event.moments.map((name) => (
              <Chip
                key={name}
                label={name}
                on={moment === name}
                onClick={() => onMoment(name)}
              />
            ))}
          </div>
        )}
      </header>

      {loading && photos.length === 0 ? (
        <Empty>{copy.gallery.loading}</Empty>
      ) : photos.length === 0 ? (
        <Empty>{moment ? copy.gallery.emptyMoment : copy.gallery.empty}</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, position) => (
            <button
              key={photo.id}
              onClick={() => onOpen(photos, position)}
              className="tile relative overflow-hidden bg-burgundy-soft"
            >
              <img
                src={mediaUrl(photo.web_key)}
                loading="lazy"
                alt={copy.gallery.by(names.get(photo.guest_id) ?? '')}
                className="size-full object-cover"
              />
              {photo.like_count > 0 && (
                <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-cream drop-shadow">
                  <IconHeart className="size-4" filled />
                  <span className="stamped text-[0.65rem]">{photo.like_count}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <div ref={sentinel} className="h-px" />
    </>
  )
}

/** Fetches the next page while the guest is still a screen away from the end,
 *  so the grid never stops under their thumb. */
function useSentinel(onMore: () => void, done: boolean, count: number) {
  const mark = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = mark.current
    if (!target || done) return

    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onMore()
      },
      { rootMargin: '600px' },
    )
    watcher.observe(target)
    return () => watcher.disconnect()
  }, [onMore, done, count])

  return mark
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
