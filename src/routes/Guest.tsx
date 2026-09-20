import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '../lib/session'
import { useGuests, useLivePhotos, useSettings } from '../lib/photos'
import { useHearts } from '../lib/likes'
import { useChallenges } from '../lib/challenges'
import { useMessages } from '../lib/messages'
import { enqueuePhotos, subscribeToQueue, type QueueState } from '../lib/upload-queue'
import { Flash, useFlash } from '../components/Flash'
import { PhotoViewer } from '../components/PhotoViewer'
import { GuestBar, type Tab } from '../components/guest/GuestBar'
import { Feed } from '../components/guest/Feed'
import { Hunt } from '../components/guest/Hunt'
import { Book } from '../components/guest/Book'
import { Me } from '../components/guest/Me'
import type { Photo } from '../lib/database.types'

interface Props {
  session: Session
  onLeave: () => void
}

export function Guest({ session, onLeave }: Props) {
  const { photos, loading } = useLivePhotos()
  const guests = useGuests()
  const settings = useSettings()
  const challenges = useChallenges()
  const { messages } = useMessages()
  const hearts = useHearts(session.guestId)

  const [tab, setTab] = useState<Tab>('feed')
  const [viewing, setViewing] = useState<{ list: Photo[]; index: number } | null>(null)
  const [queue, setQueue] = useState<QueueState>({ pending: 0, stalled: false })
  const [flashing, fireFlash] = useFlash()

  const cameraInput = useRef<HTMLInputElement>(null)
  const rollInput = useRef<HTMLInputElement>(null)
  // Set the instant before the camera opens and read back when its file
  // arrives, which is the only moment both facts are known at once.
  const shootingFor = useRef<string | null>(null)

  useEffect(() => subscribeToQueue(setQueue), [])

  const names = useMemo(
    () => new Map(guests.map((guest) => [guest.id, guest.display_name])),
    [guests],
  )

  const live = useMemo(() => new Map(photos.map((photo) => [photo.id, photo])), [photos])
  const viewingList = viewing?.list.map((photo) => live.get(photo.id) ?? photo) ?? []

  function shoot(challengeId: string | null) {
    shootingFor.current = challengeId
    cameraInput.current?.click()
  }

  async function accept(files: FileList | null) {
    if (!files?.length) return
    fireFlash()
    const challengeId = shootingFor.current
    shootingFor.current = null
    await enqueuePhotos([...files], challengeId)
  }

  return (
    <div className="min-h-dvh">
      <Flash firing={flashing} />

      <main style={{ paddingBottom: 'calc(var(--guest-bar-height) + 3rem + env(safe-area-inset-bottom))' }}>
        {tab === 'feed' && (
          <Feed
            photos={photos}
            names={names}
            hearts={hearts}
            loading={loading}
            onOpen={(list, index) => setViewing({ list, index })}
            onPick={() => rollInput.current?.click()}
          />
        )}

        {tab === 'hunt' && (
          <Hunt
            challenges={challenges}
            photos={photos}
            guestId={session.guestId}
            onShoot={shoot}
          />
        )}

        {tab === 'book' && (
          <Book messages={messages} names={names} guestId={session.guestId} />
        )}

        {tab === 'me' && (
          <Me
            photos={photos}
            me={guests.find((guest) => guest.id === session.guestId)}
            guestId={session.guestId}
            name={session.name}
            settings={settings}
            onOpen={(list, index) => setViewing({ list, index })}
            onLeave={onLeave}
          />
        )}
      </main>

      {viewing && viewingList.length > 0 && (
        <PhotoViewer
          photos={viewingList}
          startIndex={viewing.index}
          names={names}
          challenges={challenges}
          hearts={hearts}
          guestId={session.guestId}
          onClose={() => setViewing(null)}
        />
      )}

      <GuestBar
        tab={tab}
        onTab={setTab}
        onShoot={() => shoot(null)}
        queue={queue}
        cameraInput={cameraInput}
        rollInput={rollInput}
        onFiles={(files) => void accept(files)}
      />
    </div>
  )
}
