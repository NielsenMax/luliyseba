import { useState, type ReactNode } from 'react'
import { copy } from '../copy'
import { getSession, type Session } from '../lib/session'
import { useGuestNames, useGuests, useSettings } from '../lib/photos'
import { useChallenges } from '../lib/challenges'
import { useAlbumStats } from '../lib/stats'
import { Join } from './Join'
import { PhotosPanel } from '../components/admin/PhotosPanel'
import { BookPanel } from '../components/admin/BookPanel'
import { GuestsPanel } from '../components/admin/GuestsPanel'
import { ScreenPanel } from '../components/admin/ScreenPanel'
import { EventPanel } from '../components/admin/EventPanel'
import { RoscaPanel } from '../components/admin/RoscaPanel'
import { IconBook, IconGrid, IconHunt, IconPeople, IconScreen, IconStats } from '../components/icons'

type Tab = keyof typeof copy.admin.tabs

const TABS: { name: Tab; icon: ReactNode }[] = [
  { name: 'photos', icon: <IconGrid /> },
  { name: 'book', icon: <IconBook /> },
  { name: 'guests', icon: <IconPeople /> },
  { name: 'rosca', icon: <IconHunt /> },
  { name: 'screen', icon: <IconScreen /> },
  { name: 'event', icon: <IconStats /> },
]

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

  return <Console session={session} />
}

function Console({ session }: { session: Session }) {
  const [tab, setTab] = useState<Tab>('photos')
  const challenges = useChallenges()
  const { guests } = useGuests()
  const names = useGuestNames()
  const settings = useSettings()
  const stats = useAlbumStats()

  return (
    <div className="min-h-dvh">
      <header
        className="sticky top-0 z-10 bg-burgundy/95 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <h1 className="text-xl">{copy.admin.tabs[tab]}</h1>
      </header>

      <main style={{ paddingBottom: 'calc(var(--tabbar-height) + env(safe-area-inset-bottom))' }}>
        {tab === 'photos' && <PhotosPanel stats={stats} />}
        {tab === 'book' && <BookPanel names={names} stats={stats} />}
        {tab === 'guests' && <GuestsPanel guests={guests} />}
        {tab === 'rosca' && <RoscaPanel names={names} challenges={challenges} />}
        {tab === 'screen' && (
          <ScreenPanel settings={settings} challenges={challenges} hostId={session.guestId} />
        )}
        {tab === 'event' && <EventPanel stats={stats} settings={settings} />}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-airmail/15 bg-burgundy-soft"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {TABS.map(({ name, icon }) => (
          <button
            key={name}
            onClick={() => setTab(name)}
            aria-current={tab === name}
            className={`flex flex-col items-center gap-1 py-2.5 ${
              tab === name ? 'text-cream' : 'text-airmail-dim'
            }`}
          >
            {icon}
            <span className="tab-label text-[0.55rem] leading-tight">{copy.admin.tabs[name]}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
