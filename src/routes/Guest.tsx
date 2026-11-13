import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '../lib/session'
import { useGuests, useLivePhotos, useSettings } from '../lib/photos'
import { useMyHearts } from '../lib/likes'
import { useChallenges } from '../lib/challenges'
import { useMessages } from '../lib/messages'
import { EMPTY_QUEUE, enqueuePhotos, subscribeToQueue, type QueueState } from '../lib/upload-queue'
import { Flash, useFlash } from '../components/Flash'
import { PhotoViewer } from '../components/PhotoViewer'
import { GuestBar, type PhotoSource, type Tab } from '../components/guest/GuestBar'
import { keepCopies } from '../lib/keep-copy'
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
  const [tab, setTab] = useState<Tab>('hunt')
  const [moment, setMoment] = useState<string | null>(null)
  const [viewing, setViewing] = useState<{ list: Photo[]; index: number } | null>(null)
  const [queue, setQueue] = useState<QueueState>(EMPTY_QUEUE)
  const [unreadable, setUnreadable] = useState(0)
  // Held until the guest saves them, whatever the upload does: when the queue
  // cannot store a photo, this is the only copy left.
  const [unsaved, setUnsaved] = useState<File[]>([])
  const [flashing, fireFlash] = useFlash()

  const { photos, loading, more, exhausted } = useLivePhotos({ moment })
  const { guests, reload: refreshGuests } = useGuests()
  const settings = useSettings()
  const challenges = useChallenges()
  const { messages } = useMessages()
  const hearts = useMyHearts(session.guestId)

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

  function pick(challengeId: string | null) {
    shootingFor.current = challengeId
    rollInput.current?.click()
  }

  async function keep() {
    const batch = unsaved
    if (await keepCopies(batch)) {
      setUnsaved((current) => current.filter((file) => !batch.includes(file)))
    }
  }

  async function accept(files: File[], source: PhotoSource) {
    // Read before the early return: a guest who opens the camera for a consigna
    // and backs out would otherwise stamp it on whatever they upload next.
    const challengeId = shootingFor.current
    shootingFor.current = null
    if (!files.length) return
    if (source === 'camera') setUnsaved((current) => [...current, ...files])
    fireFlash()
    setUnreadable(await enqueuePhotos(files, challengeId))
  }

  return (
    <div className="min-h-dvh">
      <Flash firing={flashing} />

      <main
        style={{
          paddingBottom: 'calc(var(--guest-bar-height) + 3rem + env(safe-area-inset-bottom))',
        }}
      >
        {tab === 'feed' && (
          <Feed
            photos={photos}
            names={names}
            settings={settings}
            loading={loading}
            moment={moment}
            onMoment={setMoment}
            onOpen={(list, index) => setViewing({ list, index })}
            onPick={() => pick(null)}
            onMore={more}
            exhausted={exhausted}
          />
        )}

        {tab === 'hunt' && (
          <Hunt
            challenges={challenges}
            guestId={session.guestId}
            name={names.get(session.guestId) ?? session.name}
            uploadsPending={queue.pending}
            challengesWaiting={queue.challengesWaiting}
            onShoot={shoot}
            onPick={pick}
          />
        )}

        {tab === 'book' && <Book messages={messages} names={names} guestId={session.guestId} />}

        {tab === 'me' && (
          <Me
            me={guests.find((guest) => guest.id === session.guestId)}
            guestId={session.guestId}
            name={names.get(session.guestId) ?? session.name}
            settings={settings}
            onOpen={(list, index) => setViewing({ list, index })}
            onChanged={refreshGuests}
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
        unreadable={unreadable}
        cameraInput={cameraInput}
        rollInput={rollInput}
        unsaved={unsaved.length}
        onKeep={() => void keep()}
        onForgetUnsaved={() => setUnsaved([])}
        onFiles={(files, source) => void accept(files, source)}
      />
    </div>
  )
}
