import { useState } from 'react'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { useMessages } from '../../lib/messages'
import { purgeDeletedMessages, setMessageStatus } from '../../lib/admin'
import { IconButton } from './IconButton'
import { IconCheck, IconHide, IconMic, IconRestore, IconShow, IconTrash, IconVideo } from '../icons'
import type { AlbumStats, ContentStatus } from '../../lib/database.types'

const FILTERS: { status: ContentStatus; label: string }[] = [
  { status: 'visible', label: 'Firmadas' },
  { status: 'pending', label: 'Esperando' },
  { status: 'hidden', label: 'Ocultas' },
  { status: 'deleted', label: copy.admin.trash },
]

interface Props {
  names: Map<string, string>
  stats: AlbumStats | null
}

export function BookPanel({ names, stats }: Props) {
  const [filter, setFilter] = useState<ContentStatus>('visible')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmingPurge, setConfirmingPurge] = useState(false)

  const { messages: shown } = useMessages({ status: filter })
  const ids = [...selected]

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
            {label} {stats?.messages_by_status[status] ?? 0}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="px-6 py-16 text-center text-airmail-dim">No hay firmas acá.</p>
      ) : (
        <ul className="flex flex-col gap-2 px-4">
          {shown.map((message) => (
            <li key={message.id}>
              <button
                onClick={() =>
                  setSelected((current) => {
                    const next = new Set(current)
                    if (next.has(message.id)) next.delete(message.id)
                    else next.add(message.id)
                    return next
                  })
                }
                aria-pressed={selected.has(message.id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left ${
                  selected.has(message.id) ? 'border-cream bg-burgundy-soft' : 'border-airmail/20'
                }`}
              >
                <span className="flex items-center gap-2">
                  {message.kind === 'audio' && <IconMic className="size-4 text-airmail" />}
                  {message.kind === 'video' && <IconVideo className="size-4 text-airmail" />}
                  <span className="wordmark text-xl text-cream">
                    {names.get(message.guest_id) ?? ''}
                  </span>
                </span>

                {message.body && (
                  <span className="mt-1 block whitespace-pre-wrap text-sm text-cream/80">
                    {message.body}
                  </span>
                )}
                {message.media_key && (
                  <span className="stamped mt-1 block text-xs text-airmail-dim">
                    {message.duration_ms ? copy.book.duration(message.duration_ms) : message.kind}
                  </span>
                )}
              </button>

              {selected.has(message.id) && message.media_key && (
                <div className="px-4 pt-2">
                  {message.kind === 'audio' ? (
                    <audio controls preload="none" src={mediaUrl(message.media_key)} className="w-full" />
                  ) : (
                    <video controls playsInline preload="metadata" src={mediaUrl(message.media_key)} className="w-full rounded-xl" />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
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
                onClick={() => act(() => setMessageStatus(ids, 'visible'))}
              />
            )}
            {filter === 'visible' && (
              <IconButton
                icon={<IconHide />}
                label={copy.admin.hide}
                onClick={() => act(() => setMessageStatus(ids, 'hidden'))}
              />
            )}
            {(filter === 'hidden' || filter === 'deleted') && (
              <IconButton
                icon={filter === 'deleted' ? <IconRestore /> : <IconShow />}
                label={filter === 'deleted' ? copy.admin.restore : copy.admin.unhide}
                onClick={() => act(() => setMessageStatus(ids, 'visible'))}
              />
            )}
            {filter !== 'deleted' && (
              <IconButton
                icon={<IconTrash />}
                label={copy.admin.delete}
                tone="danger"
                onClick={() => act(() => setMessageStatus(ids, 'deleted'))}
              />
            )}
          </div>
        </div>
      )}

      {filter === 'deleted' && shown.length > 0 && ids.length === 0 && (
        <div className="px-4 py-6">
          {confirmingPurge ? (
            <div className="rounded-2xl border border-kraft/40 p-4">
              <p className="text-sm text-cream/80">{copy.admin.emptyTrashWarning}</p>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => void purgeDeletedMessages(shown).then(() => setConfirmingPurge(false))}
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
