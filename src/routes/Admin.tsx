import { useState } from 'react'
import { copy } from '../copy'
import { getSession, type Session } from '../lib/session'
import { useGuests, useLivePhotos, useSettings } from '../lib/photos'
import { Join } from './Join'
import { PhotosPanel } from '../components/admin/PhotosPanel'
import { GuestsPanel } from '../components/admin/GuestsPanel'
import { ScreenPanel } from '../components/admin/ScreenPanel'
import { EventPanel } from '../components/admin/EventPanel'

type Tab = keyof typeof copy.admin.tabs

const TABS: Tab[] = ['photos', 'guests', 'screen', 'event']

export function Admin({ onJoined }: { onJoined: (session: Session) => void }) {
  const [session, setSession] = useState(getSession)

  if (!session?.host) {
    return (
      <Join
        hostOnly
        onJoined={(joined) => {
          setSession(joined)
          onJoined(joined)
        }}
      />
    )
  }

  return <Console />
}

function Console() {
  const [tab, setTab] = useState<Tab>('photos')
  const { photos } = useLivePhotos({ includeModerated: true })
  const guests = useGuests()
  const settings = useSettings()

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 bg-wine/95 px-4 pt-4 backdrop-blur">
        <h1 className="text-2xl">{copy.admin.heading}</h1>
        <nav className="mt-3 flex gap-1 border-b border-toile/20">
          {TABS.map((name) => (
            <button
              key={name}
              onClick={() => setTab(name)}
              className={`px-4 py-3 text-sm ${
                tab === name ? 'border-b-2 border-blush text-paper' : 'text-paper/50'
              }`}
            >
              {copy.admin.tabs[name]}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'photos' && <PhotosPanel photos={photos} />}
      {tab === 'guests' && <GuestsPanel guests={guests} photos={photos} />}
      {tab === 'screen' && <ScreenPanel settings={settings} />}
      {tab === 'event' && <EventPanel guests={guests} photos={photos} />}
    </div>
  )
}
