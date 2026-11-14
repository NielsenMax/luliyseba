import { useEffect, useState } from 'react'
import { event } from '../../../event.config'
import { copy } from '../../copy'
import { mediaUrl } from '../../lib/media'
import { isWinningPlace, missionPhotos, setDelivered, useFinishers, useMissionsDone } from '../../lib/rosca'
import type { Challenge, Photo, RoscaFinisher } from '../../lib/database.types'
import { IconCheck } from '../icons'

interface Props {
  names: Map<string, string>
  challenges: Challenge[]
}

/** Built for the person handing out the prizes: one hand, a phone, a queue of
 *  guests holding up their screens. */
export function RoscaPanel({ names, challenges }: Props) {
  const finishers = useFinishers()
  const [open, setOpen] = useState<string | null>(null)

  const missions = challenges
    .filter((challenge) => challenge.status === 'active')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))

  const nameOf = (finisher: RoscaFinisher) => names.get(finisher.guest_id) ?? ''
  const sameName = sharedNames(finishers.map(nameOf))
  const winners = finishers.filter((finisher) => isWinningPlace(finisher.place))
  const late = finishers.filter((finisher) => !isWinningPlace(finisher.place))
  const delivered = winners.filter((finisher) => finisher.delivered_at).length

  const missionsDone = useMissionsDone(missions)
  const finished = new Set(finishers.map((finisher) => finisher.guest_id))
  const playing = [...missionsDone]
    .filter(([guestId]) => !finished.has(guestId))
    .sort(([a, doneA], [b, doneB]) => doneB - doneA || (names.get(a) ?? '').localeCompare(names.get(b) ?? ''))

  function row(finisher: RoscaFinisher) {
    return (
      <Finisher
        key={finisher.guest_id}
        finisher={finisher}
        name={nameOf(finisher)}
        nameIsShared={sameName.has(normalized(nameOf(finisher)))}
        missions={missions}
        open={open === finisher.guest_id}
        onToggle={() => setOpen(open === finisher.guest_id ? null : finisher.guest_id)}
      />
    )
  }

  return (
    <div className="px-4 pb-10">
      <p className="stamped pb-4 text-sm text-airmail">
        {copy.admin.roscaTaken(finishers.length, event.rosca.winningPlaces)} ·{' '}
        {copy.admin.roscaDelivered(delivered)}
      </p>

      {finishers.length === 0 && <p className="py-10 text-airmail-dim">{copy.admin.roscaEmpty}</p>}

      <ul className="divide-y divide-airmail/15">{winners.map(row)}</ul>

      {playing.length > 0 && (
        <section className="mt-10">
          <h2 className="postal-label pb-2 text-[0.6rem] text-airmail">{copy.admin.roscaPlaying}</h2>
          <ul className="divide-y divide-airmail/15">
            {playing.map(([guestId, done]) => (
              <Player
                key={guestId}
                guestId={guestId}
                name={names.get(guestId) ?? ''}
                done={done}
                missions={missions}
                open={open === guestId}
                onToggle={() => setOpen(open === guestId ? null : guestId)}
              />
            ))}
          </ul>
        </section>
      )}

      {late.length > 0 && (
        <section className="mt-10 opacity-70">
          <h2 className="postal-label pb-2 text-[0.6rem] text-airmail">{copy.admin.roscaLate}</h2>
          <ul className="divide-y divide-airmail/15">{late.map(row)}</ul>
        </section>
      )}
    </div>
  )
}

interface FinisherProps {
  finisher: RoscaFinisher
  name: string
  nameIsShared: boolean
  missions: Challenge[]
  open: boolean
  onToggle: () => void
}

function Finisher({ finisher, name, nameIsShared, missions, open, onToggle }: FinisherProps) {
  const isDelivered = finisher.delivered_at !== null
  const finishedAt = new Date(finisher.finished_at).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <button onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-4 text-left">
          <span className="stamped w-24 shrink-0 whitespace-nowrap text-2xl tabular-nums text-cream">
            {copy.rosca.place(finisher.place)}
          </span>
          <span className="min-w-0">
            <span className={`block truncate ${isDelivered ? 'text-cream/45' : 'text-cream'}`}>
              {name}
            </span>
            <span className="stamped block text-xs text-airmail-dim">
              {copy.admin.roscaFinishedAt(finishedAt)}
            </span>
            {nameIsShared && (
              <span className="block text-xs text-kraft">{copy.admin.roscaSameName}</span>
            )}
          </span>
        </button>

        {isWinningPlace(finisher.place) && (
          <button
            onClick={() => void setDelivered(finisher.guest_id, !isDelivered)}
            aria-pressed={isDelivered}
            aria-label={isDelivered ? copy.admin.roscaUndeliver : copy.admin.roscaDeliver}
            className={`grid size-12 shrink-0 place-items-center rounded-full border ${
              isDelivered ? 'border-cream bg-cream text-burgundy' : 'border-airmail/40 text-cream'
            }`}
          >
            <IconCheck />
          </button>
        )}
      </div>

      {open && <MissionPhotos guestId={finisher.guest_id} missions={missions} />}
    </li>
  )
}

interface PlayerProps {
  guestId: string
  name: string
  done: number
  missions: Challenge[]
  open: boolean
  onToggle: () => void
}

function Player({ guestId, name, done, missions, open, onToggle }: PlayerProps) {
  return (
    <li className="py-3">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full min-w-0 items-center gap-4 text-left">
        <span className="stamped w-24 shrink-0 whitespace-nowrap text-lg tabular-nums text-airmail">
          {copy.admin.roscaProgress(done, missions.length)}
        </span>
        <span className="min-w-0 truncate text-cream">{name}</span>
      </button>

      {open && <MissionPhotos guestId={guestId} missions={missions} />}
    </li>
  )
}

function MissionPhotos({ guestId, missions }: { guestId: string; missions: Challenge[] }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null)

  useEffect(() => {
    let active = true
    void missionPhotos(guestId).then((found) => active && setPhotos(found))
    return () => {
      active = false
    }
  }, [guestId])

  if (!photos) return null

  return (
    <ul className="mt-3 grid grid-cols-2 gap-2">
      {missions.map((mission) => {
        const photo = photos.find((candidate) => candidate.challenge_id === mission.id)
        return (
          <li key={mission.id}>
            {photo ? (
              <a href={mediaUrl(photo.original_key ?? photo.web_key)} target="_blank" rel="noreferrer">
                {photo.kind === 'video' ? (
                  <video
                    src={mediaUrl(photo.web_key)}
                    muted
                    playsInline
                    preload="metadata"
                    className="aspect-square w-full rounded-lg bg-burgundy-deep object-cover"
                  />
                ) : (
                  <img
                    src={mediaUrl(photo.web_key)}
                    alt=""
                    loading="lazy"
                    className="aspect-square w-full rounded-lg bg-burgundy-deep object-cover"
                  />
                )}
              </a>
            ) : (
              <div className="grid aspect-square w-full place-items-center rounded-lg border border-dashed border-kraft/50 text-sm text-kraft">
                {copy.admin.roscaMissing}
              </div>
            )}
            <p className="mt-1 truncate text-xs text-airmail">{mission.title ?? mission.prompt}</p>
          </li>
        )
      })}
    </ul>
  )
}

function normalized(name: string): string {
  return name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()
}

/** Two guests may well share a name; it only matters at the counter, where
 *  the screen they hold up tells them apart. */
function sharedNames(names: string[]): Set<string> {
  const seen = new Set<string>()
  const shared = new Set<string>()
  for (const name of names.map(normalized)) {
    if (seen.has(name)) shared.add(name)
    seen.add(name)
  }
  return shared
}
