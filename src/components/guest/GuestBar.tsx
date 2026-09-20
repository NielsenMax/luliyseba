import type { ReactNode, RefObject } from 'react'
import { copy } from '../../copy'
import type { QueueState } from '../../lib/upload-queue'
import { IconBook, IconGrid, IconHunt, IconUser } from '../icons'

export type Tab = keyof typeof copy.tabs

const TABS: { name: Tab; icon: ReactNode }[] = [
  { name: 'feed', icon: <IconGrid /> },
  { name: 'hunt', icon: <IconHunt /> },
  { name: 'book', icon: <IconBook /> },
  { name: 'me', icon: <IconUser /> },
]

interface Props {
  tab: Tab
  onTab: (tab: Tab) => void
  onShoot: () => void
  queue: QueueState
  cameraInput: RefObject<HTMLInputElement | null>
  rollInput: RefObject<HTMLInputElement | null>
  onFiles: (files: FileList | null) => void
}

/**
 * Four places to go and one thing to do. The shutter sits in the middle at
 * twice the size of anything beside it, because the night is mostly people
 * taking photos and only occasionally people reading.
 */
export function GuestBar({ tab, onTab, onShoot, queue, cameraInput, rollInput, onFiles }: Props) {
  const [left, right] = [TABS.slice(0, 2), TABS.slice(2)]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20">
      <div className="h-10 bg-gradient-to-t from-burgundy to-transparent" />

      <div
        className="bg-burgundy px-1 pt-1"
        style={{ paddingBottom: 'calc(0.6rem + env(safe-area-inset-bottom))' }}
      >
        {queue.pending > 0 && (
          <p aria-live="polite" className="pb-1 text-center text-xs text-airmail-dim">
            {queue.stalled ? copy.upload.waitingForSignal : copy.upload.queued(queue.pending)}
          </p>
        )}

        <div className="grid grid-cols-[1fr_1fr_5rem_1fr_1fr] items-end">
          {left.map((entry) => (
            <TabButton key={entry.name} {...entry} active={tab === entry.name} onTab={onTab} />
          ))}

          <div className="flex justify-center pb-1">
            <button onClick={onShoot} aria-label={copy.upload.capture} className="shutter">
              {queue.pending > 0 && !queue.stalled && <span className="shutter-ring" aria-hidden />}
            </button>
          </div>

          {right.map((entry) => (
            <TabButton key={entry.name} {...entry} active={tab === entry.name} onTab={onTab} />
          ))}
        </div>
      </div>

      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(picked) => onFiles(picked.target.files)}
      />
      <input
        ref={rollInput}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(picked) => onFiles(picked.target.files)}
      />
    </nav>
  )
}

function TabButton({
  name,
  icon,
  active,
  onTab,
}: {
  name: Tab
  icon: ReactNode
  active: boolean
  onTab: (tab: Tab) => void
}) {
  return (
    <button
      onClick={() => onTab(name)}
      aria-current={active}
      className={`flex flex-col items-center gap-1 py-1.5 ${
        active ? 'text-cream' : 'text-airmail-dim'
      }`}
    >
      {icon}
      <span className="tab-label text-[0.6rem] leading-tight">{copy.tabs[name]}</span>
    </button>
  )
}
