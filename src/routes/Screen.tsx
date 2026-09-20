import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { event } from '../../event.config'
import { copy } from '../copy'
import { getSession, type Session } from '../lib/session'
import { useGuestNames, useLivePhotos, useSettings } from '../lib/photos'
import { mediaUrl } from '../lib/media'
import { Join } from './Join'
import { Wordmark } from '../components/Wordmark'
import { Stamp } from '../components/Stamp'
import { PostmarkBackdrop } from '../components/PostmarkBackdrop'
import type { Photo } from '../lib/database.types'

export function Screen({ onJoined }: { onJoined: (session: Session) => void }) {
  const [session, setSession] = useState(getSession)

  if (!session) {
    return (
      <Join
        onJoined={(joined) => {
          setSession(joined)
          onJoined(joined)
        }}
      />
    )
  }

  return <Slideshow />
}

function Slideshow() {
  const { photos } = useLivePhotos({ limit: event.screen.bufferSize })
  const settings = useSettings()
  const names = useGuestNames()
  const qr = useJoinQr()

  const [shown, setShown] = useState<Photo[]>([])
  const cursor = useRef(0)
  const unseen = useRef<Photo[]>([])
  const announced = useRef(new Set<string>())

  useEffect(() => {
    const fresh = photos.filter((photo) => !announced.current.has(photo.id))
    for (const photo of fresh) announced.current.add(photo.id)
    // A photo taken thirty seconds ago beats one from the buffer: guests watch
    // for their own to land.
    unseen.current = [...fresh, ...unseen.current]
  }, [photos])

  const pinned = settings?.screen_pinned_photo_id
    ? photos.find((photo) => photo.id === settings.screen_pinned_photo_id)
    : undefined

  useEffect(() => {
    if (pinned || settings?.screen_paused || photos.length === 0) return

    const advance = () => {
      const next = unseen.current.shift() ?? photos[cursor.current % photos.length]
      cursor.current += 1
      if (next) setShown((current) => [next, current[0]].filter(Boolean) as Photo[])
    }

    advance()
    const timer = window.setInterval(advance, settings?.screen_slide_ms ?? event.screen.slideDurationMs)
    return () => window.clearInterval(timer)
  }, [photos, settings?.screen_paused, settings?.screen_slide_ms, pinned])

  const current = pinned ?? shown[0]
  const previous = pinned ? undefined : shown[1]

  if (!current) {
    return (
      <main className="relative isolate flex min-h-dvh flex-col items-center justify-center bg-burgundy-deep">
        <PostmarkBackdrop />
        <Stamp monogram={copy.join.monogram} className="w-28 text-airmail" />
        <Wordmark className="mt-8 text-7xl text-cream" />
        <p className="mt-6 text-2xl text-airmail-dim">{copy.screen.waiting}</p>
        {qr && settings?.screen_show_qr !== false && (
          <img src={qr} alt="" className="mt-12 w-44 rounded-sm p-2" />
        )}
      </main>
    )
  }

  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-burgundy-deep">
      <img
        src={mediaUrl(current.web_key)}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-3xl"
      />

      {previous && (
        <img
          src={mediaUrl(previous.web_key)}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-contain"
        />
      )}

      <img
        key={current.id}
        src={mediaUrl(current.web_key)}
        alt=""
        className="reveal absolute inset-0 h-full w-full object-contain"
        style={{ '--reveal-ms': `${event.screen.crossfadeMs}ms` } as React.CSSProperties}
      />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between
                      bg-gradient-to-t from-burgundy-deep to-transparent p-10">
        <div>
          <Wordmark className="text-3xl text-cream/80" />
          <p className="mt-1 text-2xl text-cream/90">
            {copy.gallery.by(names.get(current.guest_id) ?? '')}
          </p>
        </div>

        {qr && settings?.screen_show_qr !== false && (
          <div className="text-right">
            <img src={qr} alt="" className="w-32 rounded-sm" />
            <p className="postal-label mt-3 text-[0.7rem] text-airmail">
              {copy.screen.scanToJoin}
            </p>
          </div>
        )}
      </div>
    </main>
  )
}

/** The projector is opened with the same link guests scan, so no code is stored. */
function useJoinQr(): string | null {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const joinUrl = useMemo(() => {
    const code = new URLSearchParams(location.hash.replace(/^#/, '')).get('c')
    return code ? `${location.origin}/#c=${encodeURIComponent(code)}` : null
  }, [])

  useEffect(() => {
    if (!joinUrl) return
    void QRCode.toDataURL(joinUrl, {
      margin: 1,
      color: { dark: '#64252E', light: '#F4EFE6' },
      width: 512,
    }).then(setDataUrl)
  }, [joinUrl])

  return dataUrl
}
