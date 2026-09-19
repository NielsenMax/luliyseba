import { useState, type ReactNode } from 'react'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { purgeDeleted, setPhotoStatus, updateSettings } from '../../lib/admin'
import type { Photo, PhotoStatus } from '../../lib/database.types'

const FILTERS: { status: PhotoStatus; label: string }[] = [
  { status: 'visible', label: 'En la pantalla' },
  { status: 'pending', label: 'Esperando aprobación' },
  { status: 'hidden', label: 'Ocultas' },
  { status: 'deleted', label: copy.admin.trash },
]

export function PhotosPanel({ photos }: { photos: Photo[] }) {
  const [filter, setFilter] = useState<PhotoStatus>('visible')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmingPurge, setConfirmingPurge] = useState(false)

  const shown = photos.filter((photo) => photo.status === filter)
  const ids = [...selected]

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function act(action: () => Promise<void>) {
    await action()
    setSelected(new Set())
  }

  return (
    <section className="pb-32">
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {FILTERS.map(({ status, label }) => (
          <button
            key={status}
            onClick={() => {
              setFilter(status)
              setSelected(new Set())
            }}
            className={`shrink-0 rounded-full px-4 py-2 text-sm ${
              filter === status ? 'bg-blush text-wine' : 'bg-cellar text-paper/70'
            }`}
          >
            {label} ({photos.filter((photo) => photo.status === status).length})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1 px-1 sm:grid-cols-5">
        {shown.map((photo) => (
          <button
            key={photo.id}
            onClick={() => toggle(photo.id)}
            className={`relative aspect-square overflow-hidden rounded ${
              selected.has(photo.id) ? 'ring-3 ring-blush' : ''
            }`}
          >
            <img
              src={mediaUrl(photo.web_key)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </button>
        ))}
      </div>

      {ids.length > 0 && (
        <div
          className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap gap-2 bg-cellar px-4 pt-4"
          style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        >
          <span className="w-full text-sm text-toile">{copy.admin.selected(ids.length)}</span>

          {filter === 'pending' && (
            <Action onClick={() => act(() => setPhotoStatus(ids, 'visible'))}>
              {copy.admin.approve}
            </Action>
          )}
          {filter === 'visible' && (
            <Action onClick={() => act(() => setPhotoStatus(ids, 'hidden'))}>
              {copy.admin.hide}
            </Action>
          )}
          {filter === 'hidden' && (
            <Action onClick={() => act(() => setPhotoStatus(ids, 'visible'))}>
              {copy.admin.unhide}
            </Action>
          )}
          {filter === 'deleted' && (
            <Action onClick={() => act(() => setPhotoStatus(ids, 'visible'))}>
              {copy.admin.restore}
            </Action>
          )}

          {filter !== 'deleted' && ids.length === 1 && (
            <Action onClick={() => act(() => updateSettings({ screen_pinned_photo_id: ids[0]! }))}>
              {copy.admin.pin}
            </Action>
          )}
          {filter !== 'deleted' && (
            <Action danger onClick={() => act(() => setPhotoStatus(ids, 'deleted'))}>
              {copy.admin.delete}
            </Action>
          )}
        </div>
      )}

      {filter === 'deleted' && shown.length > 0 && ids.length === 0 && (
        <div className="px-4 py-6">
          {confirmingPurge ? (
            <div className="rounded-lg border border-blush/40 p-4">
              <p className="text-sm text-paper/80">{copy.admin.emptyTrashWarning}</p>
              <div className="mt-4 flex gap-2">
                <Action
                  danger
                  onClick={async () => {
                    await purgeDeleted(shown)
                    setConfirmingPurge(false)
                  }}
                >
                  {copy.admin.emptyTrashConfirm}
                </Action>
                <Action onClick={async () => setConfirmingPurge(false)}>Cancelar</Action>
              </div>
            </div>
          ) : (
            <Action danger onClick={async () => setConfirmingPurge(true)}>
              {copy.admin.emptyTrash}
            </Action>
          )}
        </div>
      )}
    </section>
  )
}

function Action({
  children,
  onClick,
  danger = false,
}: {
  children: ReactNode
  onClick: () => Promise<void>
  danger?: boolean
}) {
  return (
    <button
      onClick={() => void onClick()}
      className={`rounded-full px-5 py-3 ${
        danger ? 'bg-blush text-wine' : 'border border-toile/40 text-paper'
      }`}
    >
      {children}
    </button>
  )
}
