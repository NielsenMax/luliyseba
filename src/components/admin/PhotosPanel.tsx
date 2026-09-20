import { useState } from 'react'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { useLivePhotos } from '../../lib/photos'
import { purgeDeleted, setPhotoStatus, updateSettings } from '../../lib/admin'
import { IconButton } from './IconButton'
import { IconCheck, IconHide, IconPin, IconRestore, IconShow, IconTrash } from '../icons'
import type { AlbumStats, ContentStatus } from '../../lib/database.types'

const FILTERS: { status: ContentStatus; label: string }[] = [
  { status: 'visible', label: 'En la pantalla' },
  { status: 'pending', label: 'Esperando' },
  { status: 'hidden', label: 'Ocultas' },
  { status: 'deleted', label: copy.admin.trash },
]

export function PhotosPanel({ stats }: { stats: AlbumStats | null }) {
  const [filter, setFilter] = useState<ContentStatus>('visible')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmingPurge, setConfirmingPurge] = useState(false)

  const { photos, more, exhausted } = useLivePhotos({ status: filter })
  const ids = [...selected]

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function act(action: () => Promise<void>) {
    void action().then(() => setSelected(new Set()))
  }

  return (
    <section className="pb-36">
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {FILTERS.map(({ status, label }) => (
          <button
            key={status}
            onClick={() => {
              setFilter(status)
              setSelected(new Set())
            }}
            className={`shrink-0 rounded-full px-4 py-2.5 text-sm ${
              filter === status ? 'bg-cream text-burgundy' : 'bg-burgundy-soft text-cream/70'
            }`}
          >
            {label} {stats?.photos_by_status[status] ?? 0}
          </button>
        ))}
      </div>

      {photos.length === 0 ? (
        <p className="px-6 py-16 text-center text-airmail-dim">No hay fotos acá.</p>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 sm:grid-cols-5">
          {photos.map((photo) => (
            <button
              key={photo.id}
              onClick={() => toggle(photo.id)}
              aria-pressed={selected.has(photo.id)}
              className={`relative aspect-square overflow-hidden ${
                selected.has(photo.id) ? 'ring-3 ring-inset ring-cream' : ''
              }`}
            >
              <img
                src={mediaUrl(photo.web_key)}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
              {selected.has(photo.id) && (
                <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-cream text-burgundy">
                  <IconCheck className="size-4" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {!exhausted && (
        <button
          onClick={more}
          className="postal-label mx-auto mt-5 block rounded-full border border-airmail/40 px-6 py-3 text-[0.6rem] text-airmail"
        >
          {copy.me.olderPhotos}
        </button>
      )}

      {ids.length > 0 && (
        <div
          className="fixed inset-x-0 z-20 border-t border-airmail/15 bg-burgundy-soft px-4 py-3"
          style={{ bottom: 'calc(var(--tabbar-height) + env(safe-area-inset-bottom))' }}
        >
          <p className="pb-2 text-sm text-airmail">{copy.admin.selected(ids.length)}</p>

          <div className="flex gap-2 overflow-x-auto">
            {filter === 'pending' && (
              <IconButton
                icon={<IconCheck />}
                label={copy.admin.approve}
                onClick={() => act(() => setPhotoStatus(ids, 'visible'))}
              />
            )}
            {filter === 'visible' && (
              <IconButton
                icon={<IconHide />}
                label={copy.admin.hide}
                onClick={() => act(() => setPhotoStatus(ids, 'hidden'))}
              />
            )}
            {(filter === 'hidden' || filter === 'deleted') && (
              <IconButton
                icon={filter === 'deleted' ? <IconRestore /> : <IconShow />}
                label={filter === 'deleted' ? copy.admin.restore : copy.admin.unhide}
                onClick={() => act(() => setPhotoStatus(ids, 'visible'))}
              />
            )}
            {filter !== 'deleted' && ids.length === 1 && (
              <IconButton
                icon={<IconPin />}
                label={copy.admin.pin}
                onClick={() => act(() => updateSettings({ screen_pinned_photo_id: ids[0]! }))}
              />
            )}
            {filter !== 'deleted' && (
              <IconButton
                icon={<IconTrash />}
                label={copy.admin.delete}
                tone="danger"
                onClick={() => act(() => setPhotoStatus(ids, 'deleted'))}
              />
            )}
          </div>
        </div>
      )}

      {filter === 'deleted' && photos.length > 0 && ids.length === 0 && (
        <div className="px-4 py-6">
          {confirmingPurge ? (
            <div className="rounded-2xl border border-kraft/40 p-4">
              <p className="text-sm text-cream/80">{copy.admin.emptyTrashWarning}</p>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => void purgeDeleted(photos).then(() => setConfirmingPurge(false))}
                  className="rounded-full bg-cream px-5 py-3 text-burgundy"
                >
                  {copy.admin.emptyTrashConfirm}
                </button>
                <button
                  onClick={() => setConfirmingPurge(false)}
                  className="rounded-full border border-airmail/40 px-5 py-3"
                >
                  {copy.photo.cancel}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmingPurge(true)}
              className="flex items-center gap-2 rounded-full border border-kraft/60 px-5 py-3 text-kraft"
            >
              <IconTrash className="size-5" />
              {copy.admin.emptyTrash}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
