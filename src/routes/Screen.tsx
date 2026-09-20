import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { event } from '../../event.config'
import { copy } from '../copy'
import { getSession, type Session } from '../lib/session'
import { useGuestNames, useLivePhotos, useSettings } from '../lib/photos'
import { useHearts } from '../lib/likes'
import { useChallenges } from '../lib/challenges'
import { useMessages } from '../lib/messages'
import { useFaceSweeper } from '../lib/faces'
import { mediaUrl } from '../lib/media'
import { Join } from './Join'
import { Wordmark } from '../components/Wordmark'
import { Stamp } from '../components/Stamp'
import { PostmarkBackdrop } from '../components/PostmarkBackdrop'
import type { Challenge, Message, Photo } from '../lib/database.types'

type Slide =
  | { kind: 'photo'; photo: Photo }
  | { kind: 'message'; message: Message }
  | { kind: 'challenge'; challenge: Challenge }
  | { kind: 'podium'; rows: { name: string; count: number }[] }

const INTERSTITIALS = ['message', 'challenge', 'podium'] as const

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

  return <Slideshow session={session} />
}

function Slideshow({ session }: { session: Session }) {
  const { photos } = useLivePhotos({ limit: event.screen.bufferSize })
  const settings = useSettings()
  const names = useGuestNames()
  const hearts = useHearts(null)
  const challenges = useChallenges()
  const { messages } = useMessages()
  const qr = useJoinQr()

  // The projector is the one machine at the party that is plugged in and idle
  // between slides, so it is where the faces get grouped.
  useFaceSweeper(session.host && settings?.faces_enabled === true)

  const [slides, setSlides] = useState<Slide[]>([])
  const unseenPhotos = useRef<Photo[]>([])
  const unseenMessages = useRef<Message[]>([])
  const announced = useRef(new Set<string>())
  const recent = useRef<string[]>([])
  const tick = useRef(0)
  const rotation = useRef(0)

  const feed = useRef({ photos, hearts, messages, challenges, names })
  feed.current = { photos, hearts, messages, challenges, names }

  useEffect(() => {
    // A photo taken thirty seconds ago beats one from the buffer: guests watch
    // for their own to land.
    const fresh = photos.filter((photo) => !announced.current.has(photo.id))
    for (const photo of fresh) announced.current.add(photo.id)
    unseenPhotos.current = [...fresh, ...unseenPhotos.current]
  }, [photos])

  useEffect(() => {
    const fresh = messages.filter(
      (message) => message.kind === 'text' && !announced.current.has(message.id),
    )
    for (const message of fresh) announced.current.add(message.id)
    unseenMessages.current = [...fresh, ...unseenMessages.current]
  }, [messages])

  const pinned = settings?.screen_pinned_photo_id
    ? photos.find((photo) => photo.id === settings.screen_pinned_photo_id)
    : undefined

  const ready = photos.length > 0
  const paused = settings?.screen_paused === true

  useEffect(() => {
    if (pinned || paused || !ready) return

    function advance() {
      tick.current += 1
      const next =
        tick.current % event.screen.interstitialEvery === 0 ? interstitial() : nextPhoto()
      if (next) setSlides((current) => [next, current[0]].filter(Boolean) as Slide[])
    }

    function nextPhoto(): Slide | null {
      const photo = unseenPhotos.current.shift() ?? draw()
      if (!photo) return null
      recent.current = [photo.id, ...recent.current].slice(0, event.screen.repeatGuard)
      return { kind: 'photo', photo }
    }

    /** Hearts buy a photo extra tickets in the draw; the guard keeps the same
     *  face off the wall twice in a row however loved it is. */
    function draw(): Photo | undefined {
      const { photos: pool, hearts: love } = feed.current
      const eligible = pool.filter((photo) => !recent.current.includes(photo.id))
      const candidates = eligible.length > 0 ? eligible : pool
      if (candidates.length === 0) return undefined

      const tickets = candidates.map(
        (photo) => 1 + (love.counts.get(photo.id) ?? 0) * event.screen.likeWeight,
      )
      let cut = Math.random() * tickets.reduce((total, one) => total + one, 0)
      for (let at = 0; at < candidates.length; at += 1) {
        cut -= tickets[at]!
        if (cut <= 0) return candidates[at]
      }
      return candidates[candidates.length - 1]
    }

    function interstitial(): Slide | null {
      for (let attempt = 0; attempt < INTERSTITIALS.length; attempt += 1) {
        const kind = INTERSTITIALS[rotation.current % INTERSTITIALS.length]!
        rotation.current += 1
        const built = build(kind)
        if (built) return built
      }
      return nextPhoto()
    }

    function build(kind: (typeof INTERSTITIALS)[number]): Slide | null {
      const { messages: book, challenges: list, photos: pool, names: who } = feed.current

      if (kind === 'message') {
        // Audio and video signatures stay in the app: the projector has no
        // speakers pointed at the room.
        const written = book.filter((message) => message.kind === 'text')
        const message = unseenMessages.current.shift() ?? pick(written)
        return message ? { kind: 'message', message } : null
      }

      if (kind === 'challenge') {
        const open = list.filter((challenge) => challenge.status === 'active')
        const challenge = pick(open)
        return challenge ? { kind: 'challenge', challenge } : null
      }

      const counts = new Map<string, number>()
      for (const photo of pool) counts.set(photo.guest_id, (counts.get(photo.guest_id) ?? 0) + 1)
      const rows = [...counts.entries()]
        .map(([id, count]) => ({ name: who.get(id) ?? '', count }))
        .filter((row) => row.name)
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)

      return rows.length >= 2 ? { kind: 'podium', rows } : null
    }

    advance()
    const timer = window.setInterval(
      advance,
      settings?.screen_slide_ms ?? event.screen.slideDurationMs,
    )
    return () => window.clearInterval(timer)
  }, [ready, paused, settings?.screen_slide_ms, pinned])

  const current: Slide | undefined = pinned ? { kind: 'photo', photo: pinned } : slides[0]
  const behind = pinned ? undefined : slides[1]
  const corner = qr && settings?.screen_show_qr !== false ? qr : null

  if (!current) {
    return (
      <main className="relative isolate flex min-h-dvh flex-col items-center justify-center bg-burgundy-deep">
        <PostmarkBackdrop />
        <Stamp monogram={copy.join.monogram} className="w-28 text-airmail" />
        <Wordmark className="mt-8 text-7xl text-cream" />
        <p className="mt-6 text-2xl text-airmail-dim">{copy.screen.waiting}</p>
        {corner && <img src={corner} alt="" className="mt-12 w-44 rounded-sm p-2" />}
      </main>
    )
  }

  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-burgundy-deep">
      {current.kind === 'photo' ? (
        <>
          <img
            src={mediaUrl(current.photo.web_key)}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-3xl"
          />

          {behind?.kind === 'photo' && (
            <img
              src={mediaUrl(behind.photo.web_key)}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full object-contain"
            />
          )}

          <img
            key={current.photo.id}
            src={mediaUrl(current.photo.web_key)}
            alt=""
            className="reveal absolute inset-0 h-full w-full object-contain"
            style={{ '--reveal-ms': `${event.screen.crossfadeMs}ms` } as React.CSSProperties}
          />
        </>
      ) : (
        <Interstitial slide={current} names={names} />
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-burgundy-deep to-transparent p-10">
        <div>
          <Wordmark className="text-3xl text-cream/80" />
          {current.kind === 'photo' ? (
            <>
              <p className="mt-1 text-2xl text-cream/90">
                {copy.gallery.by(names.get(current.photo.guest_id) ?? '')}
              </p>
              {current.photo.caption && (
                <p className="mt-1 max-w-[50ch] text-xl text-airmail">{current.photo.caption}</p>
              )}
            </>
          ) : (
            settings?.current_moment && (
              <p className="postal-label mt-2 text-sm text-airmail">{settings.current_moment}</p>
            )
          )}
        </div>

        {corner && (
          <div className="text-right">
            <img src={corner} alt="" className="w-32 rounded-sm" />
            <p className="postal-label mt-3 text-[0.7rem] text-airmail">{copy.screen.scanToJoin}</p>
          </div>
        )}
      </div>
    </main>
  )
}

function Interstitial({ slide, names }: { slide: Slide; names: Map<string, string> }) {
  const eyebrow =
    slide.kind === 'message'
      ? copy.screen.bookEyebrow
      : slide.kind === 'challenge'
        ? copy.screen.challengeEyebrow
        : copy.screen.podiumEyebrow

  return (
    <div
      className="reveal relative isolate grid h-full place-items-center px-24 text-center"
      style={{ '--reveal-ms': `${event.screen.crossfadeMs}ms` } as React.CSSProperties}
    >
      <PostmarkBackdrop />

      <div className="max-w-4xl">
        <p className="postal-label text-2xl text-airmail">{eyebrow}</p>

        {slide.kind === 'message' && (
          <>
            {/* A guest gets 600 characters. At the size a short blessing wants,
                a long one would run off the bottom of the wall. */}
            <p
              className={`mt-10 leading-snug text-cream ${
                (slide.message.body?.length ?? 0) > 140 ? 'text-3xl' : 'text-5xl'
              }`}
            >
              {slide.message.body}
            </p>
            <p className="wordmark mt-10 text-5xl text-airmail">
              {names.get(slide.message.guest_id) ?? ''}
            </p>
          </>
        )}

        {slide.kind === 'challenge' && (
          <>
            <p className="mt-10 text-6xl leading-snug text-cream">{slide.challenge.prompt}</p>
            <p className="mt-12 text-3xl text-airmail-dim">{copy.screen.joinHint}</p>
          </>
        )}

        {slide.kind === 'podium' && (
          <ol className="mx-auto mt-12 flex max-w-xl flex-col gap-8">
            {slide.rows.map((row) => (
              <li
                key={row.name}
                className="flex items-baseline justify-between gap-8 border-b border-airmail/20 pb-3"
              >
                <span className="wordmark text-6xl text-cream">{row.name}</span>
                <span className="stamped text-4xl text-airmail">{row.count}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

function pick<Item>(from: Item[]): Item | undefined {
  return from.length ? from[Math.floor(Math.random() * from.length)] : undefined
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
