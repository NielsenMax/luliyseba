import { useState } from 'react'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { claimPerson, setFacesOptOut, usePeople, usePhotosOfMe } from '../../lib/faces'
import type { Guest, Photo, Settings } from '../../lib/database.types'
import { FaceThumb } from '../FaceThumb'
import { IconCheck, IconFaces } from '../icons'
import { Empty } from './Feed'

interface Props {
  photos: Photo[]
  me: Guest | undefined
  guestId: string
  name: string
  settings: Settings | null
  onOpen: (list: Photo[], index: number) => void
  onLeave: () => void
}

export function Me({ photos, me, guestId, name, settings, onOpen, onLeave }: Props) {
  const [side, setSide] = useState<'took' | 'appear'>('took')
  const [epoch, setEpoch] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const { people, reload } = usePeople()
  const inMyFace = usePhotosOfMe(guestId, epoch)

  const grouping = settings?.faces_enabled === true && me?.faces_opt_out !== true
  const took = photos.filter((photo) => photo.guest_id === guestId)
  const shown = side === 'took' ? took : inMyFace
  const claimed = people.filter((person) => person.guestId === guestId).map((person) => person.id)

  async function toggle(clusterId: string) {
    await claimPerson(clusterId, !claimed.includes(clusterId))
    reload()
    setEpoch((n) => n + 1)
  }

  async function optOut() {
    await setFacesOptOut(true)
    reload()
    setEpoch((n) => n + 1)
  }

  return (
    <>
      <header
        className="sticky top-0 z-10 flex items-center gap-3 bg-burgundy/90 px-4 py-3 backdrop-blur"
        style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-cream text-cream">
          {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <p className="wordmark truncate text-2xl text-cream">{name}</p>
      </header>

      {grouping && (
        <div className="grid grid-cols-2 gap-2 px-4 pb-4">
          {(['took', 'appear'] as const).map((which) => (
            <button
              key={which}
              onClick={() => setSide(which)}
              aria-pressed={side === which}
              className={`postal-label rounded-full py-3 text-[0.6rem] ${
                side === which ? 'bg-cream text-burgundy' : 'bg-burgundy-soft text-airmail'
              }`}
            >
              {copy.me[which]}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <Empty>{side === 'took' ? copy.gallery.emptyMine : copy.me.emptyAppear}</Empty>
      ) : (
        <div className="grid grid-cols-3 gap-0.5">
          {shown.map((photo, position) => (
            <button
              key={photo.id}
              onClick={() => onOpen(shown, position)}
              className="aspect-square overflow-hidden bg-burgundy-soft"
            >
              <img
                src={mediaUrl(photo.web_key)}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      <section className="px-4 py-10">
        <h2 className="flex items-center gap-2 text-lg text-cream">
          <IconFaces className="size-5 text-airmail" />
          {copy.me.faces.title}
        </h2>

        {settings?.faces_enabled !== true ? (
          <p className="mt-2 text-sm text-airmail-dim">{copy.me.faces.off}</p>
        ) : me?.faces_opt_out ? (
          <p className="mt-2 text-sm text-kraft">{copy.me.faces.optOutOn}</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-airmail-dim">{copy.me.faces.notice}</p>

            {people.length === 0 ? (
              <p className="mt-6 text-sm text-airmail-dim">{copy.me.faces.empty}</p>
            ) : (
              <>
                <p className="postal-label mt-6 text-[0.6rem] text-airmail">
                  {copy.me.faces.pick}
                </p>
                <ul className="mt-3 grid grid-cols-4 gap-2">
                  {people
                    .filter((person) => person.cover)
                    .map((person) => (
                      <li key={person.id}>
                        <button
                          onClick={() => void toggle(person.id)}
                          aria-pressed={claimed.includes(person.id)}
                          aria-label={
                            claimed.includes(person.id)
                              ? copy.me.faces.notMine
                              : copy.me.faces.mine
                          }
                          className="block w-full"
                        >
                          <FaceThumb
                            src={mediaUrl(person.cover!.webKey)}
                            bbox={person.cover!.bbox}
                            aspect={person.cover!.aspect}
                            className={`aspect-square rounded-xl ${
                              claimed.includes(person.id) ? 'ring-2 ring-cream' : ''
                            }`}
                          />
                          <span className="stamped mt-1 block text-center text-[0.6rem] text-airmail-dim">
                            {claimed.includes(person.id) ? (
                              <IconCheck className="mx-auto size-4 text-cream" />
                            ) : (
                              person.faceCount
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
              </>
            )}

            <button
              onClick={() => void optOut()}
              className="mt-8 rounded-full border border-kraft/60 px-5 py-3 text-sm text-kraft"
            >
              {copy.me.faces.optOut}
            </button>
            <p className="mt-2 text-xs text-airmail-dim">{copy.me.faces.optOutHint}</p>
          </>
        )}
      </section>

      <section className="px-4 pb-10">
        {leaving ? (
          <div className="rounded-2xl border border-kraft/40 p-4">
            <p className="text-sm text-cream/80">{copy.me.leaveWarning}</p>
            <div className="mt-4 flex gap-2">
              <button onClick={onLeave} className="rounded-full bg-cream px-5 py-3 text-burgundy">
                {copy.me.leave}
              </button>
              <button
                onClick={() => setLeaving(false)}
                className="rounded-full border border-airmail/40 px-5 py-3"
              >
                {copy.photo.cancel}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setLeaving(true)}
            className="text-sm text-airmail-dim underline underline-offset-4"
          >
            {copy.me.leave}
          </button>
        )}
      </section>
    </>
  )
}
